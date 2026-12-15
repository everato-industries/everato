# Everato Major Project Documentation

This is the Typst documentation for the Everato Major project.

## Structure

- `main.typ` - Main document file that includes all sections
- `template.typ` - Custom template with styling and formatting
- `certificate.typ` - Certificate page
- `acknowledgement.typ` - Acknowledgement page
- `introduction.typ` - Introduction section
- `advantages.typ` - Advantages over market leaders
- `technologies.typ` - Technologies used
- `architecture.typ` - System architecture and implementation
- `conclusion.typ` - Conclusion section
- `appendix.typ` - Quick start guide

## Compilation

### Using Typst CLI

```bash
# Compile to PDF
typst compile main.typ

# Watch mode (auto-recompile on changes)
typst watch main.typ

# Compile with custom output name
typst compile main.typ everato-documentation.pdf
```

### Using Make

```bash
# Compile once
make

# Watch mode
make watch

# Clean build artifacts
make clean
```

## Requirements

- Typst CLI installed (https://github.com/typst/typst)

### Installation

**Linux:**
```bash
# Using cargo
cargo install --git https://github.com/typst/typst --locked typst-cli

# Or download binary from releases
wget https://github.com/typst/typst/releases/latest/download/typst-x86_64-unknown-linux-musl.tar.xz
tar -xf typst-x86_64-unknown-linux-musl.tar.xz
sudo mv typst-x86_64-unknown-linux-musl/typst /usr/local/bin/
```

**macOS:**
```bash
brew install typst
```

## Editing

Open any `.typ` file in VS Code with the Typst LSP extension for syntax highlighting and autocomplete.

Recommended VS Code extensions:
- Typst LSP (nvarner.typst-lsp)
- Typst Preview (mgt19937.typst-preview)

## Output

The compiled PDF will be generated as `main.pdf` (or your custom name).
