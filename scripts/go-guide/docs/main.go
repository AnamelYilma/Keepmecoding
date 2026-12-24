// Command docs prints the first sentence of the documentation for every public name in the given packages, as JSON.
package main

import (
	"encoding/json"
	"go/ast"
	"go/build"
	"go/doc"
	"go/parser"
	"go/token"
	"log"
	"os"
	"path/filepath"
)

func main() {
	out := map[string]map[string]string{}
	for _, path := range os.Args[1:] {
		pkg, err := build.Import(path, "", 0)
		if err != nil {
			log.Fatal(err)
		}
		fset := token.NewFileSet()
		var files []*ast.File
		for _, name := range pkg.GoFiles {
			f, err := parser.ParseFile(fset, filepath.Join(pkg.Dir, name), nil, parser.ParseComments)
			if err != nil {
				log.Fatal(err)
			}
			files = append(files, f)
		}
		d, err := doc.NewFromFiles(fset, files, path)
		if err != nil {
			log.Fatal(err)
		}
		names := map[string]string{}
		add := func(name, text string) {
			if s := d.Synopsis(text); s != "" {
				names[name] = s
			}
		}
		funcs := func(list []*doc.Func, prefix string) {
			for _, f := range list {
				add(prefix+f.Name, f.Doc)
			}
		}
		funcs(d.Funcs, "")
		for _, t := range d.Types {
			add(t.Name, t.Doc)
			funcs(t.Funcs, "")
			funcs(t.Methods, t.Name+".")
		}
		out[path] = names
	}
	if err := json.NewEncoder(os.Stdout).Encode(out); err != nil {
		log.Fatal(err)
	}
}
