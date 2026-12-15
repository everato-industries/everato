#import "template.typ": *

#show: project.with(
  title: "Everato: An Open Source Portable and Self Hosted Event Organizing Platform",
  authors: (
    (name: "Piush Bose", roll: "231001112019"),
    (name: "Adrija Chakraborty", roll: "231001112070"),
    (name: "Debayan Sahana", roll: "231001112091"),
    (name: "Ratul Dey", roll: "231001112086"),
  ),
  academic_year: "2025-2027",
  department: "Department of Computer Applications",
  hod_name: "Dr. Dibyendu Kumar Pal",
)

#include "coverpage.typ"
#include "certificate.typ"
#include "acknowledgement.typ"

#pagebreak()
#outline(title: "Table of Contents", indent: auto)

#pagebreak()

#include "introduction.typ"
#include "advantages.typ"
#include "technologies.typ"
#include "architecture.typ"
#include "conclusion.typ"
#include "appendix.typ"
