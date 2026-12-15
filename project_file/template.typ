// Custom template for the Major project documentation

#let project(
  title: "",
  authors: (),
  academic_year: "",
  department: "",
  hod_name: "",
  body,
) = {
  // Set document metadata
  set document(title: title, author: authors.map(a => a.name))

  // Set page properties
  set page(
    paper: "a4",
    margin: (left: 1in, right: 1in, top: 1in, bottom: 1in),
    numbering: "1",
    number-align: center,
  )

  // Set text properties
  set text(
    font: "Serif",
    size: 11pt,
    lang: "en",
  )

  // Set monospace font for code
  show raw: set text(font: "Lilex")

  // Set paragraph properties
  set par(
    justify: true,
    leading: 0.65em,
    first-line-indent: 0em,
  )

  // Set heading properties
  show heading.where(level: 1): it => {
    // Don't apply special styling to Table of Contents
    if it.body == [Table of Contents] {
      pagebreak(weak: true)
      set text(size: 18pt, weight: "bold")
      block(
        above: 2em,
        below: 1.5em,
        text(it.body),
      )
    } else {
      pagebreak(weak: true)
      set text(size: 36pt, weight: "bold")
      v(1fr)
      block(
        text(it.body),
      )
      v(1fr)
      v(2em)
    }
  }

  show heading.where(level: 2): it => {
    set text(size: 14pt, weight: "bold")
    block(
      above: 2em,
      below: 2.5em,
      text(it.body),
    )
  }

  show heading.where(level: 3): it => {
    set text(size: 12pt, weight: "bold")
    block(
      above: 1.5em,
      below: 2em,
      text(it.body),
    )
  }

  // Set link styling
  show link: set text(fill: blue)

  // Set code block styling
  show raw.where(block: true): block.with(
    fill: luma(240),
    inset: 10pt,
    radius: 4pt,
    width: 100%,
  )

  show raw.where(block: false): box.with(
    fill: luma(240),
    inset: (x: 3pt, y: 0pt),
    outset: (y: 3pt),
    radius: 2pt,
  )

  // Set list styling
  set list(indent: 1em)
  set enum(indent: 1em)

  // Set figure caption styling
  show figure.caption: it => [
    #set text(size: 9pt, fill: gray, style: "italic")
    #it
  ]

  // Store project info in state for use in other files
  state("project-title").update(title)
  state("project-authors").update(authors)
  state("academic-year").update(academic_year)
  state("department").update(department)
  state("hod-name").update(hod_name)

  body
}

// Reusable 16:9 screenshot frame keeping full image visible with zero cropping
#let shot16_9(path, caption_text) = {
  layout(size => {
    let w = size.width
    let h = w * 9 / 16
    figure(
      block(
        width: w,
        height: h,
        fill: rgb("#faf8f5"),
        stroke: 0.6pt + luma(200),
        radius: 4pt,
        clip: true,
        inset: 2pt,
        image(path, width: 100%, height: 100%, fit: "contain"),
      ),
      caption: caption_text,
    )
  })
}
