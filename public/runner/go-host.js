// Runs a Go program compiled to js/wasm with an in-memory file system. Used for the Go compiler, the Go linker and the
// user's program. Load it before wasm_exec.js, which reads globalThis.fs, globalThis.process and globalThis.path.
(() => {
  const encoder = new TextEncoder();
  const MAX_OUTPUT = 200_000;
  let state;

  const fail = (code) => Object.assign(new Error(code), { code });
  const statOf = (path) => {
    const file = state.files.get(path);
    const isDir = !file && state.dirs.has(path);
    if (!file && !isDir) return null;
    return {
      dev: 1, ino: 1, nlink: 1, uid: 0, gid: 0, rdev: 0, blksize: 4096, blocks: 0, atimeMs: 0, mtimeMs: 0, ctimeMs: 0,
      mode: isDir ? 0o40755 : 0o100755,
      size: file ? file.size : 0,
      isDirectory: () => isDir,
    };
  };
  const statCall = (path, cb) => {
    const stat = statOf(path);
    if (stat) cb(null, stat);
    else cb(fail('ENOENT'));
  };
  const grow = (file, size) => {
    if (size > file.data.length) {
      const next = new Uint8Array(Math.max(size, file.data.length * 2));
      next.set(file.data.subarray(0, file.size));
      file.data = next;
    }
  };
  const print = (bytes) => {
    if (state.output.length >= MAX_OUTPUT) return;
    const text = state.decoder.decode(bytes, { stream: true });
    state.output += text;
    // Sent as it is printed, so the text survives when a run is stopped for taking too long.
    globalThis.onGoOutput?.(text);
    if (state.output.length >= MAX_OUTPUT) state.output = `${state.output.slice(0, MAX_OUTPUT)}\n[output cut: too long]\n`;
  };
  const unsupported = (...args) => args[args.length - 1](fail('ENOSYS'));
  const done = (...args) => args[args.length - 1](null);

  globalThis.fs = {
    constants: { O_WRONLY: 1, O_RDWR: 2, O_CREAT: 64, O_TRUNC: 512, O_APPEND: 1024, O_EXCL: 128, O_DIRECTORY: 65536 },
    writeSync(fd, buf) {
      print(buf);
      return buf.length;
    },
    write(fd, buf, offset, length, position, cb) {
      const bytes = buf.subarray(offset, offset + length);
      if (fd === 1 || fd === 2) {
        print(bytes);
        return cb(null, length);
      }
      const handle = state.fds.get(fd);
      if (!handle?.file) return cb(fail('EBADF'));
      const at = position ?? handle.pos;
      grow(handle.file, at + length);
      handle.file.data.set(bytes, at);
      handle.file.size = Math.max(handle.file.size, at + length);
      if (position === null) handle.pos += length;
      cb(null, length);
    },
    read(fd, buf, offset, length, position, cb) {
      if (fd === 0) return cb(null, 0);
      const handle = state.fds.get(fd);
      if (!handle?.file) return cb(fail('EBADF'));
      const at = position ?? handle.pos;
      const bytes = handle.file.data.subarray(at, Math.max(at, Math.min(handle.file.size, at + length)));
      buf.set(bytes, offset);
      if (position === null) handle.pos += bytes.length;
      cb(null, bytes.length);
    },
    open(path, flags, mode, cb) {
      let file = state.files.get(path);
      if (!file && !state.dirs.has(path)) {
        if (!(flags & 64)) return cb(fail('ENOENT'));
        file = { data: new Uint8Array(1024), size: 0 };
        state.files.set(path, file);
      }
      if (file && flags & 512) file.size = 0;
      const fd = state.nextFd++;
      state.fds.set(fd, { path, file, pos: 0 });
      cb(null, fd);
    },
    close(fd, cb) {
      state.fds.delete(fd);
      cb(null);
    },
    fstat(fd, cb) {
      statCall(state.fds.get(fd)?.path, cb);
    },
    stat: statCall,
    lstat: statCall,
    ftruncate(fd, size, cb) {
      const file = state.fds.get(fd)?.file;
      if (!file) return cb(fail('EBADF'));
      grow(file, size);
      file.size = size;
      cb(null);
    },
    mkdir(path, perm, cb) {
      state.dirs.add(path);
      cb(null);
    },
    unlink(path, cb) {
      cb(state.files.delete(path) ? null : fail('ENOENT'));
    },
    rename(from, to, cb) {
      const file = state.files.get(from);
      if (!file) return cb(fail('ENOENT'));
      state.files.set(to, file);
      state.files.delete(from);
      cb(null);
    },
    readdir: unsupported, readlink: unsupported, link: unsupported, symlink: unsupported, rmdir: unsupported, truncate: unsupported,
    chmod: done, fchmod: done, chown: done, fchown: done, lchown: done, utimes: done, fsync: done,
  };
  globalThis.process = {
    pid: 1, ppid: 1,
    getuid: () => 0, getgid: () => 0, geteuid: () => 0, getegid: () => 0, getgroups: () => [],
    umask: () => 0, cwd: () => '/', chdir() {},
  };
  globalThis.path = { resolve: (...parts) => parts.join('/') };

  /** inputs: { path: string | Uint8Array }. Returns the exit code, printed text and a reader for written files. */
  globalThis.runGoWasm = async (module, argv, inputs = {}) => {
    state = {
      files: new Map(), dirs: new Set(['/', '/tmp', '/work']), fds: new Map(), nextFd: 10, output: '', decoder: new TextDecoder(),
    };
    for (const [path, value] of Object.entries(inputs)) {
      const data = typeof value === 'string' ? encoder.encode(value) : value;
      state.files.set(path, { data, size: data.length });
    }
    const current = state;
    const go = new globalThis.Go();
    go.argv = argv;
    go.env = { GOOS: 'js', GOARCH: 'wasm', TMPDIR: '/tmp', HOME: '/', GOROOT: '/goroot' };
    let exitCode = 0;
    go.exit = (code) => { exitCode = code; };
    const instance = await WebAssembly.instantiate(module, go.importObject);
    await go.run(instance);
    return {
      exitCode,
      output: current.output,
      readFile: (path) => {
        const file = current.files.get(path);
        return file && file.data.slice(0, file.size);
      },
    };
  };
})();
