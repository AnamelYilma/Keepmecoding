// Command go-guide is the Go typing helper for the browser editor: completion, hover, parameter hints and live errors.
// It uses Go's own parser and type checker, compiled to WebAssembly. It only reads code and never runs it.
package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"go/ast"
	"go/importer"
	"go/parser"
	"go/scanner"
	"go/token"
	"go/types"
	"io"
	"path"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"syscall/js"
	"unicode/utf16"
	"unicode/utf8"
)

const (
	// Stands in for the name the user has not typed yet, so "user." still parses.
	placeholder    = "kmcCursor"
	maxDiagnostics = 20
)

type request struct {
	Kind  string            `json:"kind"`
	Path  string            `json:"path"`
	Pos   int               `json:"pos"`
	Files map[string]string `json:"files"`
}

// edit inserts text. Offsets sent to the editor count UTF-16 units, like JavaScript strings.
type edit struct {
	From   int    `json:"from"`
	Insert string `json:"insert"`
	Path   string `json:"path"`
}

type option struct {
	Label     string `json:"label"`
	Type      string `json:"type"`
	Detail    string `json:"detail,omitempty"`
	Signature string `json:"signature,omitempty"`
	Doc       string `json:"doc,omitempty"`
	Apply     string `json:"apply,omitempty"`
	Boost     int    `json:"boost,omitempty"`
	Import    *edit  `json:"import,omitempty"`
}

type diagnostic struct {
	From     int    `json:"from"`
	To       int    `json:"to"`
	Severity string `json:"severity"`
	Message  string `json:"message"`
	Fixes    []edit `json:"fixes,omitempty"`
}

type hoverInfo struct {
	From      int    `json:"from"`
	To        int    `json:"to"`
	Signature string `json:"signature"`
	Doc       string `json:"doc,omitempty"`
}

type signatureInfo struct {
	Prefix    string   `json:"prefix"`
	Params    []string `json:"params"`
	Separator string   `json:"separator"`
	Suffix    string   `json:"suffix"`
	Active    int      `json:"active"`
	Doc       string   `json:"doc"`
	Start     int      `json:"start"`
}

var (
	fset = token.NewFileSet()
	std  types.Importer
	meta struct {
		Packages map[string][2]int            `json:"packages"`
		Docs     map[string]map[string]string `json:"docs"`
	}
	stdPaths  []string
	versionRE = regexp.MustCompile(`^v\d+$`)
)

type stdImporter struct{}

func (stdImporter) Import(p string) (*types.Package, error) {
	if _, ok := meta.Packages[p]; !ok && p != "unsafe" {
		return nil, errors.New("not in the standard library")
	}
	return std.Import(p)
}

func packageName(p string) string {
	if versionRE.MatchString(path.Base(p)) {
		p = path.Dir(p)
	}
	return path.Base(p)
}

func pathsForName(name string) []string {
	var out []string
	for _, p := range stdPaths {
		if packageName(p) == name {
			out = append(out, p)
		}
	}
	return out
}

func byteOffset(src string, units int) int {
	n := 0
	for i, r := range src {
		if n >= units {
			return i
		}
		n += utf16.RuneLen(r)
	}
	return len(src)
}

func unitOffset(src string, offset int) int {
	n := 0
	for _, r := range src[:min(max(offset, 0), len(src))] {
		n += utf16.RuneLen(r)
	}
	return n
}

type checked struct {
	src    string
	file   *ast.File
	tok    *token.File
	files  []*ast.File
	pkg    *types.Package
	info   *types.Info
	syntax scanner.ErrorList
	errs   []types.Error
}

func check(files map[string]string, active string) *checked {
	fset = token.NewFileSet()
	c := &checked{src: files[active], info: &types.Info{
		Types:      map[ast.Expr]types.TypeAndValue{},
		Defs:       map[*ast.Ident]types.Object{},
		Uses:       map[*ast.Ident]types.Object{},
		Selections: map[*ast.SelectorExpr]*types.Selection{},
	}}
	names := make([]string, 0, len(files))
	for name := range files {
		names = append(names, name)
	}
	sort.Strings(names)
	for _, name := range names {
		f, err := parser.ParseFile(fset, name, files[name], parser.ParseComments|parser.AllErrors|parser.SkipObjectResolution)
		if f == nil {
			continue
		}
		// The runner builds every file as package main, so the check does the same.
		if f.Name == nil {
			f.Name = ast.NewIdent("main")
		}
		f.Name.Name = "main"
		c.files = append(c.files, f)
		if name == active {
			c.file = f
			c.tok = fset.File(f.FileStart)
			errors.As(err, &c.syntax)
		}
	}
	if c.file == nil || c.tok == nil {
		return nil
	}
	conf := types.Config{Importer: stdImporter{}, Sizes: types.SizesFor("gc", "wasm"), Error: func(err error) {
		if e, ok := err.(types.Error); ok {
			c.errs = append(c.errs, e)
		}
	}}
	c.pkg, _ = conf.Check("main", fset, c.files, c.info)
	return c
}

func (c *checked) qualifier(p *types.Package) string {
	if p == c.pkg {
		return ""
	}
	return p.Name()
}

func (c *checked) offset(p token.Pos) int {
	if int(p) < c.tok.Base() || int(p) > c.tok.Base()+c.tok.Size() {
		return 0
	}
	return c.tok.Offset(p)
}

func (c *checked) units(p token.Pos) int { return unitOffset(c.src, c.offset(p)) }

// importEdit adds an import line in the active file.
func (c *checked) importEdit(p string) *edit {
	for _, d := range c.file.Decls {
		if g, ok := d.(*ast.GenDecl); ok && g.Tok == token.IMPORT && g.Lparen.IsValid() {
			return &edit{From: c.units(g.Lparen + 1), Insert: "\n\t" + strconv.Quote(p), Path: p}
		}
	}
	if !c.file.Name.Pos().IsValid() || !c.file.Package.IsValid() {
		return nil
	}
	// The name was replaced with "main", so find the end of the line in the text.
	end := c.offset(c.file.Name.Pos())
	if i := strings.IndexByte(c.src[end:], '\n'); i >= 0 {
		end += i
	} else {
		end = len(c.src)
	}
	return &edit{From: unitOffset(c.src, end), Insert: "\n\nimport " + strconv.Quote(p), Path: p}
}

func (c *checked) lint() []diagnostic {
	out := []diagnostic{}
	add := func(offset int, severity, message string, fixes []edit) {
		offset = min(max(offset, 0), len(c.src))
		if len(out) >= maxDiagnostics {
			return
		}
		out = append(out, diagnostic{unitOffset(c.src, offset), unitOffset(c.src, tokenEnd(c.src, offset)), severity, message, fixes})
	}
	// A syntax error makes the type checker guess, so show it alone, as the compiler does.
	if len(c.syntax) > 0 {
		for _, e := range c.syntax {
			add(e.Pos.Offset, "error", e.Msg, nil)
		}
		return out
	}
	for _, e := range c.errs {
		if strings.HasPrefix(e.Msg, "\t") || !e.Pos.IsValid() || fset.File(e.Pos) != c.tok {
			continue
		}
		severity := "error"
		if e.Soft {
			severity = "warning"
		}
		message := e.Msg
		var fixes []edit
		if rest, ok := strings.CutPrefix(message, "could not import "); ok {
			name, _, _ := strings.Cut(rest, " (")
			message = strconv.Quote(name) + " cannot be used here. Only the Go standard library works."
		} else if name, ok := strings.CutPrefix(message, "undefined: "); ok && strings.HasPrefix(c.src[c.offset(e.Pos):], name+".") {
			for _, p := range pathsForName(name) {
				if ed := c.importEdit(p); ed != nil {
					fixes = append(fixes, *ed)
				}
			}
			if len(fixes) > 0 {
				message = strconv.Quote(name) + " is used but not imported."
			}
		}
		add(c.offset(e.Pos), severity, message, fixes)
	}
	return out
}

func isWord(r rune) bool {
	return r == '_' || r >= '0' && r <= '9' || r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= utf8.RuneSelf
}

// tokenEnd is where the underline stops: the end of the word or string, or one character.
func tokenEnd(src string, from int) int {
	rest := src[from:]
	if rest == "" {
		return from
	}
	if rest[0] == '"' {
		if i := strings.IndexAny(rest[1:], "\"\n"); i >= 0 {
			return from + i + 2
		}
	}
	if i := strings.IndexFunc(rest, func(r rune) bool { return !isWord(r) }); i > 0 {
		return from + i
	} else if i < 0 {
		return len(src)
	}
	_, size := utf8.DecodeRuneInString(rest)
	return from + size
}

func deref(t types.Type) types.Type {
	if p, ok := types.Unalias(t).(*types.Pointer); ok {
		return p.Elem()
	}
	return t
}

func (c *checked) doc(o types.Object) string {
	if o == nil || o.Pkg() == nil {
		return ""
	}
	if o.Pkg() == c.pkg {
		return c.sourceDoc(o.Pos())
	}
	name := o.Name()
	if f, ok := o.(*types.Func); ok {
		if recv := f.Signature().Recv(); recv != nil {
			if n, ok := types.Unalias(deref(recv.Type())).(*types.Named); ok {
				name = n.Obj().Name() + "." + name
			}
		}
	}
	return meta.Docs[o.Pkg().Path()][name]
}

// sourceDoc finds the comment above a declaration in the challenge files.
func (c *checked) sourceDoc(pos token.Pos) string {
	text := ""
	for _, f := range c.files {
		if pos < f.FileStart || pos > f.FileEnd {
			continue
		}
		ast.Inspect(f, func(n ast.Node) bool {
			switch n := n.(type) {
			case *ast.FuncDecl:
				if n.Name.Pos() == pos {
					text = n.Doc.Text()
				}
			case *ast.GenDecl:
				for _, s := range n.Specs {
					if t, ok := s.(*ast.TypeSpec); ok && t.Name.Pos() == pos {
						if text = t.Doc.Text(); text == "" {
							text = n.Doc.Text()
						}
					}
				}
			case *ast.Field:
				for _, name := range n.Names {
					if name.Pos() == pos {
						if text = n.Doc.Text(); text == "" {
							text = n.Comment.Text()
						}
					}
				}
			}
			return text == ""
		})
	}
	return strings.TrimSpace(text)
}

func (c *checked) option(o types.Object, boost int) option {
	out := option{Label: o.Name(), Boost: boost, Signature: types.ObjectString(o, c.qualifier), Doc: c.doc(o)}
	kind := func() string { return types.TypeString(o.Type(), c.qualifier) }
	switch o := o.(type) {
	case *types.Func:
		out.Type = "function"
		out.Detail = strings.TrimPrefix(kind(), "func")
	case *types.Var:
		out.Type = "variable"
		if o.IsField() {
			out.Type = "property"
		}
		out.Detail = kind()
	case *types.Const:
		out.Type = "constant"
		out.Detail = kind()
	case *types.TypeName:
		out.Type = "type"
	case *types.PkgName:
		out.Type = "namespace"
		out.Detail = strconv.Quote(o.Imported().Path())
	default:
		out.Type = "function"
	}
	return out
}

func (c *checked) packageMembers(p *types.Package, imp *edit) []option {
	var out []option
	for _, name := range p.Scope().Names() {
		if o := p.Scope().Lookup(name); o.Exported() {
			item := c.option(o, 0)
			item.Import = imp
			out = append(out, item)
		}
	}
	return out
}

func (c *checked) typeMembers(t types.Type, isType bool) []option {
	var out []option
	seen := map[string]bool{}
	add := func(o types.Object, boost int) {
		if seen[o.Name()] || o.Name() == "_" || !o.Exported() && o.Pkg() != c.pkg {
			return
		}
		seen[o.Name()] = true
		out = append(out, c.option(o, boost))
	}
	if !isType {
		level := []types.Type{t}
		visited := map[types.Type]bool{}
		for depth := 0; len(level) > 0; depth++ {
			var next []types.Type
			for _, item := range level {
				item = types.Unalias(deref(item))
				s, ok := item.Underlying().(*types.Struct)
				if !ok || visited[item] {
					continue
				}
				visited[item] = true
				for i := range s.NumFields() {
					f := s.Field(i)
					add(f, max(2-depth, 0))
					if f.Embedded() {
						next = append(next, f.Type())
					}
				}
			}
			level = next
		}
	}
	// A variable can also call the methods of its pointer.
	if _, ptr := types.Unalias(t).(*types.Pointer); !ptr && !types.IsInterface(t) && !isType {
		t = types.NewPointer(t)
	}
	set := types.NewMethodSet(t)
	for i := range set.Len() {
		add(set.At(i).Obj(), 1)
	}
	return out
}

// enclosing returns the innermost call, literal or function body around pos.
func (c *checked) enclosing(pos token.Pos) ast.Node {
	var found ast.Node
	ast.Inspect(c.file, func(n ast.Node) bool {
		if n == nil || pos < n.Pos() || pos > n.End() {
			return false
		}
		switch n := n.(type) {
		case *ast.CallExpr:
			if n.Lparen < pos && pos <= n.Rparen {
				found = n
			}
		case *ast.CompositeLit:
			if n.Lbrace < pos && pos <= n.Rbrace {
				found = n
			}
		case *ast.BlockStmt:
			if n.Lbrace < pos && pos <= n.Rbrace {
				found = n
			}
		}
		return true
	})
	return found
}

func (c *checked) literalFields(pos token.Pos, before string) []option {
	before = strings.TrimRight(before, " \t\r\n")
	if !strings.HasSuffix(before, "{") && !strings.HasSuffix(before, ",") {
		return nil
	}
	lit, ok := c.enclosing(pos).(*ast.CompositeLit)
	if !ok || c.info.Types[lit].Type == nil {
		return nil
	}
	s, ok := deref(c.info.Types[lit].Type).Underlying().(*types.Struct)
	if !ok {
		return nil
	}
	used := map[string]bool{}
	for _, e := range lit.Elts {
		if kv, ok := e.(*ast.KeyValueExpr); ok {
			if id, ok := kv.Key.(*ast.Ident); ok {
				used[id.Name] = true
			}
		}
	}
	var out []option
	for i := range s.NumFields() {
		f := s.Field(i)
		if used[f.Name()] || !f.Exported() && f.Pkg() != c.pkg {
			continue
		}
		item := c.option(f, 5)
		item.Apply = f.Name() + ": "
		out = append(out, item)
	}
	return out
}

func complete(req request) any {
	src := req.Files[req.Path]
	cursor := byteOffset(src, req.Pos)
	start := cursor
	for start > 0 {
		r, size := utf8.DecodeLastRuneInString(src[:start])
		if !isWord(r) {
			break
		}
		start -= size
	}
	// Check the code with a full name at the cursor. The editor filters the list by what is typed.
	files := map[string]string{}
	for name, text := range req.Files {
		files[name] = text
	}
	files[req.Path] = src[:start] + placeholder + src[cursor:]
	c := check(files, req.Path)
	if c == nil {
		return nil
	}
	pos := c.tok.Pos(start)
	result := map[string]any{"from": unitOffset(src, start)}

	if before := strings.TrimRight(src[:start], " \t\r\n"); strings.HasSuffix(before, ".") && !strings.HasSuffix(before, "..") {
		var sel *ast.SelectorExpr
		ast.Inspect(c.file, func(n ast.Node) bool {
			if s, ok := n.(*ast.SelectorExpr); ok && s.Sel.Pos() == pos {
				sel = s
			}
			return sel == nil
		})
		if sel == nil {
			return nil
		}
		if id, ok := sel.X.(*ast.Ident); ok {
			if p, ok := c.info.Uses[id].(*types.PkgName); ok {
				result["options"] = c.packageMembers(p.Imported(), nil)
				return result
			}
			if c.info.Uses[id] == nil {
				var out []option
				for _, p := range pathsForName(id.Name) {
					if imported, err := (stdImporter{}).Import(p); err == nil {
						out = append(out, c.packageMembers(imported, c.importEdit(p))...)
					}
				}
				result["options"] = out
				return result
			}
		}
		tv := c.info.Types[sel.X]
		if tv.Type == nil {
			return nil
		}
		result["options"] = c.typeMembers(tv.Type, tv.IsType())
		return result
	}

	out := c.literalFields(pos, src[:start])
	seen := map[string]bool{}
	inner := c.pkg.Scope().Innermost(pos)
	if inner == nil {
		inner = c.pkg.Scope()
	}
	for s := inner; s != nil && s != types.Universe; s = s.Parent() {
		boost := 3
		if s == c.pkg.Scope() || s.Parent() == c.pkg.Scope() {
			boost = 2
		}
		for _, name := range s.Names() {
			if seen[name] || name == "_" || name == "init" || name == placeholder {
				continue
			}
			if _, o := inner.LookupParent(name, pos); o != nil && o.Parent() == s {
				seen[name] = true
				out = append(out, c.option(o, boost))
			}
		}
	}
	for _, p := range stdPaths {
		if name := packageName(p); !seen[name] {
			out = append(out, option{Label: name, Type: "namespace", Detail: strconv.Quote(p), Import: c.importEdit(p), Boost: -1})
		}
	}
	result["options"] = out
	return result
}

func (c *checked) hover(units int) any {
	pos := c.tok.Pos(byteOffset(c.src, units))
	var id *ast.Ident
	ast.Inspect(c.file, func(n ast.Node) bool {
		if n == nil || pos < n.Pos() || pos > n.End() {
			return false
		}
		if i, ok := n.(*ast.Ident); ok {
			id = i
		}
		return true
	})
	if id == nil {
		return nil
	}
	o := c.info.ObjectOf(id)
	if o == nil || o.Pkg() == nil {
		return nil
	}
	text := types.ObjectString(o, c.qualifier)
	if t, ok := o.(*types.TypeName); ok && len(text) > 400 {
		text = "type " + t.Name()
	}
	return hoverInfo{c.units(id.Pos()), c.units(id.End()), text, c.doc(o)}
}

func (c *checked) signature(units int) any {
	cursor := byteOffset(c.src, units)
	call, ok := c.enclosing(c.tok.Pos(cursor)).(*ast.CallExpr)
	if !ok {
		return nil
	}
	tv := c.info.Types[call.Fun]
	if tv.Type == nil || tv.IsType() {
		return nil
	}
	sig, ok := tv.Type.Underlying().(*types.Signature)
	if !ok {
		return nil
	}
	out := signatureInfo{Prefix: "func(", Params: []string{}, Separator: ", ", Suffix: ")", Start: c.units(call.Lparen)}
	var id *ast.Ident
	switch f := ast.Unparen(call.Fun).(type) {
	case *ast.Ident:
		id = f
	case *ast.SelectorExpr:
		id = f.Sel
	}
	if id != nil {
		out.Prefix = id.Name + "("
		out.Doc = c.doc(c.info.Uses[id])
	}
	for i := range sig.Params().Len() {
		p := sig.Params().At(i)
		text := types.TypeString(p.Type(), c.qualifier)
		if s, ok := p.Type().(*types.Slice); ok && sig.Variadic() && i == sig.Params().Len()-1 {
			text = "..." + types.TypeString(s.Elem(), c.qualifier)
		}
		out.Params = append(out.Params, strings.TrimSpace(p.Name()+" "+text))
	}
	if n := sig.Results().Len(); n > 0 {
		text := types.TypeString(sig.Results(), c.qualifier)
		if n == 1 && sig.Results().At(0).Name() == "" {
			text = strings.TrimSuffix(strings.TrimPrefix(text, "("), ")")
		}
		out.Suffix += " " + text
	}
	for _, a := range call.Args {
		if end := c.offset(a.End()); end < cursor && strings.Contains(c.src[end:cursor], ",") {
			out.Active++
		}
	}
	if sig.Variadic() {
		out.Active = min(out.Active, len(out.Params)-1)
	}
	return out
}

func handle(input string) (result string) {
	// Half-typed code can hit rare checker bugs. One missed hint is better than a dead helper.
	defer func() {
		if recover() != nil {
			result = "null"
		}
	}()
	var req request
	if json.Unmarshal([]byte(input), &req) != nil {
		return "null"
	}
	var value any
	if req.Kind == "complete" {
		value = complete(req)
	} else if c := check(req.Files, req.Path); c != nil {
		switch req.Kind {
		case "lint":
			value = c.lint()
		case "hover":
			value = c.hover(req.Pos)
		case "signature":
			value = c.signature(req.Pos)
		}
	}
	b, err := json.Marshal(value)
	if err != nil {
		return "null"
	}
	return string(b)
}

func main() {
	read := func(name string) []byte {
		v := js.Global().Get(name)
		b := make([]byte, v.Length())
		js.CopyBytesToGo(b, v)
		js.Global().Delete(name)
		return b
	}
	packages := read("goGuidePackages")
	if err := json.Unmarshal(read("goGuideMeta"), &meta); err != nil {
		panic(err)
	}
	for p := range meta.Packages {
		stdPaths = append(stdPaths, p)
	}
	sort.Strings(stdPaths)
	// The file set is only for positions inside the library, which the editor never shows.
	std = importer.ForCompiler(token.NewFileSet(), "gc", func(p string) (io.ReadCloser, error) {
		at, ok := meta.Packages[p]
		if !ok {
			return nil, errors.New("unknown package " + p)
		}
		return io.NopCloser(bytes.NewReader(packages[at[0] : at[0]+at[1]])), nil
	})
	js.Global().Set("goGuide", js.FuncOf(func(_ js.Value, args []js.Value) any { return handle(args[0].String()) }))
	js.Global().Call("goGuideReady")
	select {}
}
