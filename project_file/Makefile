.PHONY: all watch clean

# Default target
all: main.pdf

# Compile the main document
main.pdf: main.typ template.typ certificate.typ acknowledgement.typ introduction.typ advantages.typ technologies.typ architecture.typ conclusion.typ appendix.typ
	typst compile main.typ
	cd ind_coverpages && typst compile --root ../ coverpage_adrija.typ
	cd ind_coverpages && typst compile --root ../ coverpage_debayan.typ
	cd ind_coverpages && typst compile --root ../ coverpage_piush.typ
	cd ind_coverpages && typst compile --root ../ coverpage_ratul.typ

# Watch mode - auto-recompile on changes
watch:
	typst watch main.typ

# Clean generated files
clean:
	rm -f main.pdf

# Compile with custom name
everato-documentation.pdf: main.typ template.typ certificate.typ acknowledgement.typ introduction.typ advantages.typ technologies.typ architecture.typ conclusion.typ appendix.typ
	typst compile main.typ everato-documentation.pdf
