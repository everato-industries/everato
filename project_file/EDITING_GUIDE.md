# Typst Quick Reference for Editing

## Common Formatting

### Headings
```typst
= Level 1 Heading
== Level 2 Heading
=== Level 3 Heading
```

### Text Formatting
```typst
*bold text*
_italic text_
`inline code`
#link("https://example.com")[link text]
```

### Lists
```typst
// Unordered list
- Item 1
- Item 2
  - Nested item

// Ordered list
1. First
2. Second
3. Third
```

### Code Blocks
````typst
```language
code here
```
````

### Line Breaks
```typst
#pagebreak()  // Force new page
#v(2em)       // Vertical space
#h(1em)       // Horizontal space
```

## Document Structure

The main document (`main.typ`) includes all sections:
- Certificate
- Acknowledgement
- Introduction
- Advantages
- Technologies
- Architecture
- Conclusion
- Appendix

To edit a section, open the corresponding `.typ` file.

## Compiling

```bash
# Compile once
typst compile main.typ

# Watch mode (auto-recompile)
typst watch main.typ

# Or use make
make
make watch
```

## Tips

1. **Preview in VS Code**: Install "Typst Preview" extension for live preview
2. **Syntax highlighting**: Install "Typst LSP" extension
3. **Check for errors**: Typst will show line numbers for errors
4. **Test small changes**: Use watch mode to see changes immediately

## Common Issues

**Issue**: @ symbol causes error
**Solution**: Escape it with backslash: `\@`

**Issue**: Links not working
**Solution**: Use `#link("url")` or `#link("url")[text]`

**Issue**: Code blocks not displaying
**Solution**: Make sure language is specified after triple backticks

## Project Variables

Edit these in `main.typ`:
- Student names and roll numbers
- Project title
- Academic year
- Department name
- HOD name

## Styling

To modify document styling, edit `template.typ`:
- Page margins
- Font size and family
- Heading styles
- Colors
- Spacing
