from pathlib import Path
import re
from PIL import Image
from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION_START, WD_ORIENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT

root=Path(__file__).resolve().parents[2]
source=root/'bao_cao_du_an_ra_soat_2026_11_06.md'
dest=source.with_suffix('.docx')
doc=Document()
normal=doc.styles['Normal']
normal.font.name='Times New Roman'; normal.font.size=Pt(12)
normal.paragraph_format.space_after=Pt(6)
normal.paragraph_format.line_spacing=1.12
for name,size in [('Title',24),('Subtitle',17),('Heading 1',17),('Heading 2',14),('Heading 3',12),('Heading 4',11)]:
    st=doc.styles[name]; st.font.name='Times New Roman'; st.font.size=Pt(size)
    st.font.color.rgb=RGBColor.from_string('17365D')
    st.paragraph_format.space_before=Pt(10); st.paragraph_format.space_after=Pt(6)
    st.paragraph_format.keep_with_next=True

def section_format(section,landscape=False):
    section.orientation=WD_ORIENT.LANDSCAPE if landscape else WD_ORIENT.PORTRAIT
    section.page_width=Cm(29.7 if landscape else 21)
    section.page_height=Cm(21 if landscape else 29.7)
    section.left_margin=Cm(2.1); section.right_margin=Cm(1.7)
    section.top_margin=Cm(1.8); section.bottom_margin=Cm(1.7)
    section.header_distance=Cm(.8); section.footer_distance=Cm(.8)
section_format(doc.sections[0])
header=doc.sections[0].header.paragraphs[0]
header.text='ĐỒ ÁN 2  |  NGÂN HÀNG CÂU HỎI VÀ THI TRỰC TUYẾN'
header.runs[0].font.size=Pt(8); header.runs[0].font.color.rgb=RGBColor.from_string('666666')
footer=doc.sections[0].footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.RIGHT
r=footer.add_run('Cập nhật 09/11/2026  •  Trang '); r.font.size=Pt(9)
field=OxmlElement('w:fldSimple'); field.set(qn('w:instr'),'PAGE'); footer._p.append(field)

def inline(par,text):
    if '<br>' in text:
        for index, part in enumerate(text.split('<br>')):
            if index:
                par.add_run().add_break()
            inline(par, part)
        return
    # Keep inline links clickable and code identifiers distinguishable.
    pattern=r'(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*)'
    last=0
    for m in re.finditer(pattern,text):
        par.add_run(text[last:m.start()])
        if m.group(2):
            h=OxmlElement('w:hyperlink')
            h.set(qn('r:id'),par.part.relate_to(m.group(3),RT.HYPERLINK,is_external=True))
            r=OxmlElement('w:r'); props=OxmlElement('w:rPr')
            color=OxmlElement('w:color'); color.set(qn('w:val'),'1767A5'); props.append(color)
            underline=OxmlElement('w:u'); underline.set(qn('w:val'),'single'); props.append(underline)
            r.append(props); t=OxmlElement('w:t'); t.text=m.group(2); r.append(t); h.append(r); par._p.append(h)
        else:
            r=par.add_run(m.group(4) or m.group(5) or m.group(6))
            if m.group(4):r.bold=True
            if m.group(5):r.font.name='Consolas';r.font.size=Pt(9)
            if m.group(6):r.italic=True
        last=m.end()
    par.add_run(text[last:])

def cell_text(cell,text,bold=False):
    p=cell.paragraphs[0];inline(p,text)
    p.paragraph_format.space_after=Pt(3)
    p.paragraph_format.space_before=Pt(2)
    p.paragraph_format.line_spacing=1.0
    for run in p.runs:
        run.font.size=Pt(9)
        if bold:run.bold=True
    cell.vertical_alignment=1

def table(rows):
    count=len(rows[0]); t=doc.add_table(rows=1,cols=count)
    t.style='Table Grid';t.autofit=False
    widths={2:[3.4,13.8],3:[6.5,7.9,2.8],4:[1.4,3.7,7.1,5.0],5:[3.4,4.5,1.2,2.5,5.6]}.get(count,[17.2/count]*count)
    # Specific wide columns for the route and review tables.
    if rows[0][:2]==['#','Method']:widths=[.7,1.6,6.2,6.3,2.4]
    elif rows[0][0]=='Mã / ưu tiên':widths=[1.5,5.2,4.0,6.5]
    elif rows[0][0]=='Mã':widths=[1.1,3.0,8.4,4.7]
    for col,w in zip(t.columns,widths):col.width=Cm(w)
    for cell,text,w in zip(t.rows[0].cells,rows[0],widths):
        cell.width=Cm(w);cell_text(cell,text,True)
        shading=OxmlElement('w:shd');shading.set(qn('w:fill'),'E8EFF7');cell._tc.get_or_add_tcPr().append(shading)
    repeat=OxmlElement('w:tblHeader');t.rows[0]._tr.get_or_add_trPr().append(repeat)
    for row in rows[1:]:
        cells=t.add_row().cells
        for c,text,w in zip(cells,row,widths):c.width=Cm(w);cell_text(c,text)
        no_split=OxmlElement('w:cantSplit');cells[0]._tc.getparent().get_or_add_trPr().append(no_split)
    doc.add_paragraph().paragraph_format.space_after=Pt(1)

lines=source.read_text(encoding='utf-8').splitlines()
i=0; figure=False;in_code=False
while i<len(lines):
    line=lines[i]
    if not line.strip():i+=1;continue
    if line.startswith('```'):
        in_code=not in_code;i+=1;continue
    if in_code:
        p=doc.add_paragraph();r=p.add_run(line);r.font.name='Consolas';r.font.size=Pt(9)
        p.paragraph_format.space_after=Pt(0);i+=1;continue
    if line.startswith('|'):
        rows=[]
        while i<len(lines) and lines[i].startswith('|'):
            parts=re.split(r'(?<!\\)\|',lines[i].strip())[1:-1]
            parts=[s.strip().replace('\\|','|') for s in parts]
            if not all(re.fullmatch(r':?-+:?',s) for s in parts):rows.append(parts)
            i+=1
        assert len({len(r) for r in rows})==1,rows[:2]
        table(rows);continue
    if line.startswith('#'):
        level=len(line)-len(line.lstrip('#'));title=line[level:].strip()
        is_figure=title.startswith('Hình ')
        if is_figure:
            # Each figure gets its own page; wide figures use landscape A4.
            j=i+1
            while j<len(lines) and not lines[j].startswith('!['):j+=1
            assert j<len(lines)
            imgpath=re.search(r'\]\(([^)]+)\)',lines[j]).group(1)
            im=Image.open(root/imgpath); landscape=im.width/im.height>1.32
            section_format(doc.add_section(WD_SECTION_START.NEW_PAGE),landscape)
            figure=True
        elif figure:
            section_format(doc.add_section(WD_SECTION_START.NEW_PAGE),False);figure=False
        elif level==2 and re.match(r'(?:[1-9]\. |Phụ lục)',title):
            doc.add_page_break()
        elif level==3 and re.match(r'UC\d+\.',title):
            doc.add_page_break()
        if level==1:
            p=doc.add_paragraph(title,'Title');p.alignment=WD_ALIGN_PARAGRAPH.CENTER
        elif level==2 and title.startswith('Hệ thống'):
            p=doc.add_paragraph(title,'Subtitle');p.alignment=WD_ALIGN_PARAGRAPH.CENTER
        else:
            p=doc.add_paragraph(style='Heading '+str(min(4,level-1)));inline(p,title)
        i+=1;continue
    if line.startswith('!['):
        match=re.match(r'!\[([^]]*)\]\(([^)]+)\)',line)
        im=Image.open(root/match.group(2));sec=doc.sections[-1]
        maxw=(sec.page_width-sec.left_margin-sec.right_margin)/914400
        maxh=5.1 if sec.orientation==WD_ORIENT.LANDSCAPE else 7.5
        width=min(maxw,maxh*im.width/im.height)
        p=doc.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(str(root/match.group(2)),width=Inches(width))
        i+=1;continue
    list_match=re.match(r'^(?:- |\d+\. )(.*)',line)
    p=doc.add_paragraph(style='List Bullet' if line.startswith('- ') else None)
    inline(p,list_match.group(1) if list_match else line)
    if not line.startswith('- '):p.alignment=WD_ALIGN_PARAGRAPH.JUSTIFY
    if line.startswith('[Mã PlantUML]'):
        p.alignment=WD_ALIGN_PARAGRAPH.CENTER
        for r in p.runs:r.font.size=Pt(9)
    i+=1

doc.core_properties.title='Báo cáo Đồ án 2 — Ngân hàng câu hỏi và thi trắc nghiệm trực tuyến'
doc.core_properties.subject='Rà soát mã nguồn và đối chiếu UML.pdf — cập nhật 09/11/2026'
doc.core_properties.author=''
doc.core_properties.keywords='UML, Use Case, Laravel, React, MySQL, Đồ án 2'
doc.save(dest)
print(f'Created {dest.name}: {dest.stat().st_size} bytes; {len(doc.tables)} tables; {len(doc.inline_shapes)} figures; {len(doc.sections)} sections.')
