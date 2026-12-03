"""Fix the reversed paragraph order in the normalization section."""
import sys
sys.stdout.reconfigure(encoding='utf-8')
from docx import Document
from docx.oxml.ns import qn
import os

DOCX_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "DOCX", "QoLocate.docx")
doc = Document(DOCX_PATH)

# The 10 inserted paragraphs are at indices 204-213 and need to be reversed
# Current order (wrong): 204=Overall, 205=Composite, ..., 212=Intro, 213=Heading
# Correct order: Heading, Intro, Housing, OECD, Income, UNDP, Environment, WHO, Composite, Overall

body = doc.element.body

# Collect the 10 elements (paragraphs 204 through 213)
inserted_elements = []
for i in range(204, 214):
    inserted_elements.append(doc.paragraphs[i]._element)

# The element AFTER our section (paragraph 214 = "System design specification")
anchor = doc.paragraphs[214]._element

# Remove all 10 from their current position
for elem in inserted_elements:
    body.remove(elem)

# Re-insert them in reversed order (so they end up correct) before the anchor
for elem in reversed(inserted_elements):
    anchor.addprevious(elem)

# Verify
doc2 = doc
for i in range(204, 214):
    print(f"{i}: {doc2.paragraphs[i].text[:80]}")

doc.save(DOCX_PATH)
print("\nSUCCESS: Fixed paragraph order")
