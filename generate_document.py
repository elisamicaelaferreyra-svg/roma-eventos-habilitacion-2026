import os
import sys
import docx
from docx import Document
from docx.shared import Inches, Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn

def create_full_document(output_filename):
    doc = Document()

    # 1. Page Setup (Margins: 2.54 cm all sides - APA standard)
    sections = doc.sections
    for section in sections:
        section.top_margin = Cm(2.54)
        section.bottom_margin = Cm(2.54)
        section.left_margin = Cm(2.54)
        section.right_margin = Cm(2.54)

    # 2. Color Palette & Typography Constants
    COLOR_PRIMARY = RGBColor(31, 78, 121)     # Deep Navy (#1F4E79 - UTN Style)
    COLOR_SECONDARY = RGBColor(46, 117, 182)  # Medium Blue (#2E75B6)
    COLOR_TEXT = RGBColor(38, 38, 38)         # Dark Gray (#262626)
    COLOR_MUTED = RGBColor(89, 89, 89)        # Muted Gray (#595959)
    HEX_PRIMARY = "1F4E79"
    HEX_LIGHT_BG = "F2F4F8"
    HEX_BORDER = "D3D3D3"

    # Helper: Set font formatting
    def format_run(run, font_name="Cambria", size_pt=11, bold=False, italic=False, color=COLOR_TEXT):
        run.font.name = font_name
        run.font.size = Pt(size_pt)
        run.bold = bold
        run.italic = italic
        run.font.color.rgb = color

    # Helper: Add Heading 1
    def add_h1(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(16)
        p.paragraph_format.space_after = Pt(6)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(text)
        format_run(run, font_name="Cambria", size_pt=16, bold=True, color=COLOR_PRIMARY)
        return p

    # Helper: Add Heading 2
    def add_h2(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(text)
        format_run(run, font_name="Cambria", size_pt=13, bold=True, color=COLOR_SECONDARY)
        return p

    # Helper: Add Heading 3
    def add_h3(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(8)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(text)
        format_run(run, font_name="Cambria", size_pt=11.5, bold=True, color=COLOR_PRIMARY)
        return p

    # Helper: Add Body Paragraph
    def add_p(text, bold_prefix=None, space_after=4, align=WD_ALIGN_PARAGRAPH.JUSTIFY):
        p = doc.add_paragraph()
        p.alignment = align
        p.paragraph_format.space_after = Pt(space_after)
        p.paragraph_format.line_spacing = 1.15
        if bold_prefix:
            r_bold = p.add_run(bold_prefix)
            format_run(r_bold, font_name="Cambria", size_pt=11, bold=True, color=COLOR_TEXT)
        if text:
            r_text = p.add_run(text)
            format_run(r_text, font_name="Cambria", size_pt=11, bold=False, color=COLOR_TEXT)
        return p

    # Helper: Add Bullet Item
    def add_bullet(text, bold_prefix=None):
        p = doc.add_paragraph(style='List Bullet')
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.15
        if bold_prefix:
            r_bold = p.add_run(bold_prefix)
            format_run(r_bold, font_name="Cambria", size_pt=11, bold=True, color=COLOR_TEXT)
        if text:
            r_text = p.add_run(text)
            format_run(r_text, font_name="Cambria", size_pt=11, bold=False, color=COLOR_TEXT)
        return p

    # Helper: Style Tables professionally
    def style_table(table, col_widths, headers, rows_data):
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        # Add Header Row
        hdr_row = table.rows[0]
        for i, header_text in enumerate(headers):
            cell = hdr_row.cells[i]
            cell.text = header_text
            cell.width = col_widths[i]
            # Background
            shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{HEX_PRIMARY}"/>')
            cell._tc.get_or_add_tcPr().append(shading)
            # Text format
            for paragraph in cell.paragraphs:
                paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
                for run in paragraph.runs:
                    format_run(run, font_name="Cambria", size_pt=10, bold=True, color=RGBColor(255, 255, 255))
        
        # Add Data Rows
        for r_idx, row_values in enumerate(rows_data):
            row = table.add_row()
            bg_color = HEX_LIGHT_BG if (r_idx % 2 == 1) else "FFFFFF"
            for c_idx, cell_value in enumerate(row_values):
                cell = row.cells[c_idx]
                cell.text = str(cell_value)
                cell.width = col_widths[c_idx]
                shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{bg_color}"/>')
                cell._tc.get_or_add_tcPr().append(shd)
                for paragraph in cell.paragraphs:
                    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
                    for run in paragraph.runs:
                        format_run(run, font_name="Cambria", size_pt=9.5, bold=False, color=COLOR_TEXT)

    # Helper: Add Code/SQL block
    def add_code_block(sql_text):
        tbl = doc.add_table(rows=1, cols=1)
        tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        cell = tbl.cell(0, 0)
        cell.width = Cm(16)
        shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="F8F9FA"/>')
        cell._tc.get_or_add_tcPr().append(shd)
        border = parse_xml(f'<w:tcBorders {nsdecls("w")}><w:top w:val="single" w:sz="4" w:space="0" w:color="{HEX_PRIMARY}"/><w:left w:val="single" w:sz="16" w:space="0" w:color="{HEX_PRIMARY}"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="{HEX_PRIMARY}"/><w:right w:val="single" w:sz="4" w:space="0" w:color="{HEX_PRIMARY}"/></w:tcBorders>')
        cell._tc.get_or_add_tcPr().append(border)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.line_spacing = 1.05
        run = p.add_run(sql_text)
        format_run(run, font_name="Consolas", size_pt=9, bold=False, color=RGBColor(33, 37, 41))

    # ==========================================
    # 1. PORTADA
    # ==========================================
    p_inst = doc.add_paragraph()
    p_inst.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_inst.paragraph_format.space_before = Pt(0)
    p_inst.paragraph_format.space_after = Pt(2)
    r = p_inst.add_run("Universidad Tecnológica Nacional")
    format_run(r, font_name="Cambria", size_pt=17, bold=True, color=COLOR_PRIMARY)

    p_fac = doc.add_paragraph()
    p_fac.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_fac.paragraph_format.space_after = Pt(12)
    r = p_fac.add_run("Facultad Regional Tucumán")
    format_run(r, font_name="Cambria", size_pt=14, bold=True, color=COLOR_SECONDARY)

    # Logo UTN
    if os.path.exists("utn_logo.gif"):
        p_logo = doc.add_paragraph()
        p_logo.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_logo.paragraph_format.space_after = Pt(10)
        run_logo = p_logo.add_run()
        run_logo.add_picture("utn_logo.gif", width=Inches(1.2))

    p_carrera = doc.add_paragraph()
    p_carrera.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_carrera.paragraph_format.space_after = Pt(10)
    r = p_carrera.add_run("Habilitación Profesional")
    format_run(r, font_name="Cambria", size_pt=14, bold=True, color=COLOR_MUTED)

    p_titulo = doc.add_paragraph()
    p_titulo.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_titulo.paragraph_format.space_after = Pt(14)
    r = p_titulo.add_run("RomaEventos - Sistema Web de Gestión, Cotización y Reserva de Quincho para Eventos Particulares")
    format_run(r, font_name="Cambria", size_pt=17, bold=True, color=COLOR_PRIMARY)

    # Imagen de Portada Quincho
    if os.path.exists("quincho.jpg"):
        p_quincho = doc.add_paragraph()
        p_quincho.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_quincho.paragraph_format.space_after = Pt(14)
        run_q = p_quincho.add_run()
        run_q.add_picture("quincho.jpg", width=Inches(4.2))

    p_autor = doc.add_paragraph()
    p_autor.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_autor.paragraph_format.space_after = Pt(2)
    r = p_autor.add_run("Elisa Micaela Ferreyra")
    format_run(r, font_name="Cambria", size_pt=13, bold=True, color=COLOR_TEXT)

    p_legajo = doc.add_paragraph()
    p_legajo.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_legajo.paragraph_format.space_after = Pt(6)
    r = p_legajo.add_run("Carrera: Tecnicatura Universitaria en Programación / Analista en Sistemas")
    format_run(r, font_name="Cambria", size_pt=11, italic=True, color=COLOR_MUTED)

    p_anio = doc.add_paragraph()
    p_anio.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_anio.paragraph_format.space_after = Pt(0)
    r = p_anio.add_run("Año 2026")
    format_run(r, font_name="Cambria", size_pt=12, bold=True, color=COLOR_PRIMARY)

    doc.add_page_break()

    # ==========================================
    # 2. ÍNDICE GENERAL DEL PROYECTO
    # ==========================================
    add_h1("Índice General")

    toc_items = [
        ("Introducción", "3"),
        ("    Contexto y Justificación", "3"),
        ("    Innovación y Metodología", "4"),
        ("    Objetivo del Sistema", "4"),
        ("        - Puntos clave", "4"),
        ("    Alcance del Proyecto", "5"),
        ("Visión General del Sistema", "6"),
        ("    Arquitectura Cliente-Servidor", "6"),
        ("    Backend (Servidor API REST)", "6"),
        ("        - Funciones Adicionales y Seguridad", "7"),
        ("    Frontend (Cliente Web)", "7"),
        ("        - Flujo de Comunicación y UX", "8"),
        ("Tecnologías Utilizadas", "9"),
        ("    1. Backend (Lógica de Negocio y Servidor)", "9"),
        ("    2. Frontend (Interfaz de Usuario)", "10"),
        ("    3. Motor de Base de Datos Relacional (PostgreSQL)", "11"),
        ("    4. Uso de Inteligencia Artificial como Asistente de Ingeniería", "11"),
        ("Requisitos del Sistema", "13"),
        ("    Requisitos Funcionales (RF)", "13"),
        ("        - RF1: Módulo de Presentación del Predio e Instalaciones", "13"),
        ("        - RF2: Módulo de Utilería y Mobiliario Alquilable", "13"),
        ("        - RF3: Módulo de Gestión de Turnos y Tarifas Dinámicas", "14"),
        ("        - RF4: Módulo de Cotizador y Presupuestador Interactivo", "14"),
        ("        - RF5: Módulo de Generación y Descarga de Presupuesto en PDF", "15"),
        ("        - RF6: Módulo de Calendario de Disponibilidad y Turnos", "15"),
        ("        - RF7: Módulo de Solicitud de Reserva y Emisión de Voucher", "16"),
        ("        - RF8: Módulo de Administración, Control de Estados y Bloqueos", "16"),
        ("        - RF9: Módulo de Reportes y Seguimiento de Eventos", "17"),
        ("        - RF10: Módulo de Administración de Caja (Ingresos y Gastos)", "17"),
        ("        - RF11: Módulo de Backup y Restauración de Base de Datos", "17"),
        ("    Requisitos No Funcionales (RNF)", "17"),
        ("        - RNF1: Rendimiento y Eficiencia", "17"),
        ("        - RNF2: Seguridad y Protección de Datos", "17"),
        ("        - RNF3: Usabilidad y Diseño Responsive", "18"),
        ("        - RNF4: Integridad de Datos y Concurrencia Transaccional", "18"),
        ("        - RNF5: Disponibilidad y Mantenibilidad", "18"),
        ("    Descripción de Funciones y Restricciones por Rol", "19"),
        ("        - Funciones Principales del Administrador", "19"),
        ("        - Restricciones del Rol Administrador", "20"),
        ("        - Funciones y Privilegios del Rol Cliente / Visitante", "20"),
        ("Modelo de Datos y Base de Datos (PostgreSQL)", "21"),
        ("    Justificación Técnica del Modelo Relacional en PostgreSQL", "21"),
        ("    Diccionario de Datos Detallado (11 Tablas Relacionales)", "22"),
        ("        - Tabla 1: usuarios", "22"),
        ("        - Tabla 2: turnos", "23"),
        ("        - Tabla 3: productos_adicionales", "23"),
        ("        - Tabla 4: reservas", "24"),
        ("        - Tabla 5: detalle_reserva_adicionales", "25"),
        ("        - Tabla 6: pagos", "25"),
        ("        - Tabla 7: bloqueos_calendario", "26"),
        ("        - Tabla 8: presupuestos", "26"),
        ("        - Tabla 9: detalle_presupuesto_adicionales", "27"),
        ("        - Tabla 10: fotos_carrusel", "27"),
        ("        - Tabla 11: movimientos_caja", "28"),
        ("    Diagrama Entidad-Relación y Cardinalidades", "28"),
        ("    Scripts DDL SQL para Creación de Base de Datos en PostgreSQL", "29"),
        ("    Scripts DML para Carga de Datos Semilla (Seed Data Inicial)", "32"),
    ]

    for title, page in toc_items:
        p_toc = doc.add_paragraph()
        p_toc.paragraph_format.space_after = Pt(2)
        p_toc.paragraph_format.line_spacing = 1.15
        r_title = p_toc.add_run(title)
        format_run(r_title, font_name="Cambria", size_pt=10.5, color=COLOR_TEXT)
        # Dots filler
        dots_len = max(3, 75 - len(title))
        r_dots = p_toc.add_run(" " + "." * dots_len + " ")
        format_run(r_dots, font_name="Cambria", size_pt=9, color=COLOR_MUTED)
        r_page = p_toc.add_run(page)
        format_run(r_page, font_name="Cambria", size_pt=10.5, bold=True, color=COLOR_PRIMARY)

    doc.add_page_break()

    # ==========================================
    # 3. INTRODUCCIÓN
    # ==========================================
    add_h1("Introducción")
    add_p("El presente documento constituye la documentación funcional y técnica completa del Sistema Web de Gestión, Cotización y Reserva del predio 'RomaEventos', especializado en el alquiler de quincho y salón para eventos sociales particulares. Este proyecto se desarrolla en el marco de la asignatura Habilitación Profesional de la Universidad Tecnológica Nacional, Facultad Regional Tucumán (UTN-FRT), con el propósito de demostrar la aplicación integral de metodologías ágiles, buenas prácticas de ingeniería de software, arquitectura full-stack moderna y diseño robusto de bases de datos relacionales en la resolución de una problemática de gestión real.")

    add_h2("Contexto y Justificación")
    add_p("La administración de predios recreativos y salones tipo quincho como 'RomaEventos', destinados al alquiler para eventos sociales particulares (cumpleaños, aniversarios, bautismos, reuniones familiares, peñas y eventos recreativos), se lleva a cabo habitualmente mediante procesos manuales, descentralizados e informales. Los propietarios y administradores gestionan consultas a través de mensajes dispersos de WhatsApp, registros en anotadores físicos o planillas de cálculo aisladas.")
    add_p("Esta modalidad operativa tradicional presenta severos inconvenientes tanto para el cliente como para el prestador del servicio:")
    add_bullet("Las personas interesadas deben consultar repetidamente qué incluye el predio, valores de mobiliario adicional (sillas y tablones extra) y disponibilidad para fechas puntuales, consumiendo valioso tiempo de atención.", bold_prefix="Consultas reiterativas y demoras de respuesta: ")
    add_bullet("Los clientes no cuentan con un canal transparente que detalle y ponga en valor que el alquiler base de RomaEventos ya incluye pileta, baño de mujeres con 3 cubículos (ideal para familias) y 1 ducha, baño de varones por aparte, sector de asador con bacha, cancha de fútbol, terreno amplio para estacionamiento, 100 sillas, 5 tablones y 1 horno pizzero.", bold_prefix="Falta de exhibición clara de las comodidades: ")
    add_bullet("La ausencia de una cotización formal inmediata genera incertidumbre en el cliente y potenciales malentendidos respecto a los valores finales acordados.", bold_prefix="Presupuestos informales: ")
    add_bullet("La anotación manual en agendas incrementa de manera drástica el riesgo de solapamiento de fechas y turnos (double booking), comprometiendo la reputación y seriedad del establecimiento.", bold_prefix="Riesgo crítico de sobreventa: ")
    add_p("Frente a esta problemática, surge la necesidad de desarrollar una solución tecnológica integral que centralice la información, ofrezca un presupuestador interactivo transparente donde el usuario seleccione las comodidades y mobiliario que necesita con cálculo de costo en tiempo real, brinde un calendario confiable de turnos disponibles y permita emitir presupuestos y comprobantes de reserva formales en formato PDF.")

    add_h2("Innovación y Metodología")
    add_p("El ciclo de vida del desarrollo se fundamenta en metodologías ágiles de ingeniería de software, implementando un enfoque iterativo e incremental que asegura entregables funcionales en etapas tempranas. Se priorizó el diseño centrado en el usuario (UX/UI), buscando una navegación fluida tanto en dispositivos móviles como en computadoras de escritorio.")
    add_p("Asimismo, como aspecto innovador en la gestión del proyecto, se incorporó la asistencia de herramientas avanzadas de Inteligencia Artificial Generativa (IA) como Google Gemini y ChatGPT. Estas tecnologías se utilizaron como asistentes estratégicos para la optimización de algoritmos de validación de disponibilidad horaria, la normalización exhaustiva del modelo de base de datos relacional y el aseguramiento de la consistencia en la documentación técnica.")

    add_h2("Objetivo del Sistema")
    add_p("El objetivo principal del sistema es optimizar, transparentar y automatizar el proceso integral de consulta, presupuestación, verificación de disponibilidad y reserva del quincho para eventos particulares, brindando herramientas de control precisas para el administrador y una experiencia ágil para los clientes.")
    add_h3("Puntos clave:")
    add_bullet("Permitir que cualquier visitante calcule el costo exacto de su evento seleccionando el turno deseado y agregando la cantidad requerida de sillas, mesas o tablones, con desglose inmediato y descarga de presupuesto en PDF.", bold_prefix="Cotización interactiva y automatizada: ")
    add_bullet("Proporcionar un calendario público interactivo organizado en turnos predefinidos (Mañana, Tarde, Noche y Jornada Completa), impidiendo el solapamiento de reservas.", bold_prefix="Control riguroso de disponibilidad: ")
    add_bullet("Destacar fotográfica y descriptivamente los servicios incluidos: pileta recreativa, asador, baños diferenciados de mujeres y varones y cancha de fútbol en terreno amplio.", bold_prefix="Puesta en valor de instalaciones: ")
    add_bullet("Dotar al dueño de un panel privado donde pueda modificar los horarios y tarifas de los turnos, gestionar el inventario de mobiliario disponible y auditar las reservas y pagos recibidos.", bold_prefix="Gestión administrativa centralizada: ")

    add_h2("Alcance del Proyecto")
    add_p("El sistema abarca el diseño, desarrollo e implementación de una plataforma web completa dividida en módulos funcionales:")
    add_bullet("Presentación visual e informativa del quincho, normas de convivencia y servicios incluidos sin costo adicional.", bold_prefix="1. Módulo Portal e Instalaciones: ")
    add_bullet("Selección de turno, cálculo de adicionales con control de stock y emisión de cotizaciones formales en formato PDF descargable.", bold_prefix="2. Módulo Cotizador y Presupuestador: ")
    add_bullet("Visualización de fechas y turnos disponibles, ocupados y bloqueados por mantenimiento.", bold_prefix="3. Módulo Calendario de Disponibilidad: ")
    add_bullet("Formulario de solicitud formal de reserva, validación de datos de contacto y generación de comprobante oficial con código único en PDF.", bold_prefix="4. Módulo de Reservas y Clientes: ")
    add_bullet("ABM de elementos alquilables (sillas, mesas, tablones) con control de stock para prevenir sobreasignación.", bold_prefix="5. Módulo de Inventario de Utilería: ")
    add_bullet("Panel seguro para inicio de sesión de administradores, edición de precios y horarios de turnos, gestión de galería, reporte de eventos y control de caja.", bold_prefix="6. Módulo Backoffice de Administración: ")
    add_bullet("Seguimiento integral de eventos realizados, en curso, pendientes y rechazados con motivo obligatorio y exportación a PDF.", bold_prefix="7. Módulo de Reportes y Seguimiento: ")
    add_bullet("Control financiero de ingresos (señas/saldos) y egresos (gastos por rotura de elementos y compra para reposición) con filtros por día, semana, mes y rango.", bold_prefix="8. Módulo de Administración de Caja: ")
    add_bullet("Exportación de copias de seguridad completas o por tabla en formatos .SQL y .JSON, más restauración ante fallas o incidentes.", bold_prefix="9. Módulo de Backup y Recuperación de BD: ")

    doc.add_page_break()

    # ==========================================
    # 4. VISIÓN GENERAL DEL SISTEMA
    # ==========================================
    add_h1("Visión General del Sistema")
    add_h2("Arquitectura Cliente-Servidor")
    add_p("El sistema está estructurado bajo el patrón de Arquitectura Cliente-Servidor Desacoplada (Full-Stack Decoupled), garantizando una clara separación de responsabilidades, alta mantenibilidad, escalabilidad e independencia de capas:")
    add_bullet("Construido en React bajo Vite, responsable exclusivo de la capa de presentación, la reactividad en el cálculo de presupuestos, la interactividad del calendario y la renderización de vistas intuitivas.", bold_prefix="Frontend (Cliente Web SPA): ")
    add_bullet("Desarrollado sobre Node.js y el framework Express, expone una API REST con endpoints seguros encargados de procesar la lógica de negocio, reglas de validación, cálculos de tarifas y autenticación de usuarios.", bold_prefix="Backend (Servidor API REST): ")
    add_bullet("PostgreSQL aloja 8 tablas relacionales fuertemente tipadas y normalizadas en 3FN, asegurando integridad referencial, consistencia transaccional y prevención estricta de conflictos de concurrencia.", bold_prefix="Base de Datos Relacional: ")

    add_h2("Backend (Servidor API REST)")
    add_p("El servidor backend centraliza el control de acceso a los datos y la ejecución de las operaciones de negocio:")
    add_bullet("Node.js en su versión LTS actual con el framework Express.js.", bold_prefix="Tecnología Principal: ")
    add_bullet("PostgreSQL mediante el cliente oficial 'pg' (node-postgres), empleando un pool de conexiones optimizado para garantizar tiempos de respuesta mínimos.", bold_prefix="Persistencia de Datos: ")
    add_bullet("Implementación de JSON Web Tokens (JWT) para sesiones sin estado y la librería Bcrypt.js para el cifrado unidireccional y seguro de las contraseñas de los usuarios administradores.", bold_prefix="Autenticación y Seguridad: ")
    add_bullet("Módulo especializado capaz de estructurar cotizaciones y comprobantes formales con formato vectorial, logotipos institucionales y tablas de desglose listas para imprimir o enviar.", bold_prefix="Motor de Generación de PDF: ")
    add_h3("Funciones Adicionales y Seguridad del Backend:")
    add_bullet("Validación estricta de esquemas de datos entrantes en cada petición HTTP, impidiendo inconsistencias antes de interactuar con la base de datos.", bold_prefix="Validación de Payloads: ")
    add_bullet("Prevención integral de inyecciones SQL a través de consultas parametrizadas obligatorias en todas las operaciones.", bold_prefix="Seguridad de Consultas: ")
    add_bullet("Habilitación de orígenes específicos para intercambio seguro de recursos entre el cliente web y la API REST.", bold_prefix="Control de CORS: ")
    add_bullet("Registro y auditoría de peticiones para monitoreo continuo de errores y trazabilidad operativa.", bold_prefix="Logging Centralizado: ")

    add_h2("Frontend (Cliente Web)")
    add_p("La interfaz de usuario está concebida para ofrecer una experiencia rápida, amigable y moderna:")
    add_bullet("React 18+ estructurado con Vite como entorno de construcción ultrarrápido y modular.", bold_prefix="Tecnología Principal: ")
    add_bullet("Tailwind CSS para estilos utilitarios modernos, responsivos y de bajo peso, complementado con la suite de iconos Lucide React.", bold_prefix="Diseño y Componentes: ")
    add_bullet("Arquitectura reactiva en la que cada incremento de sillas, mesas o tablones actualiza en milisegundos los subtotales y el monto total final.", bold_prefix="Cotizador Reactivo: ")
    add_bullet("Vistas mensuales y semanales que permiten distinguir con códigos de color los turnos libres, reservados y bloqueados.", bold_prefix="Calendario de Turnos: ")
    add_bullet("Librería cliente basada en promesas para consumir los servicios de la API REST con interceptores de autenticación.", bold_prefix="Comunicación con el Backend: ")
    add_bullet("Alertas interactivas no intrusivas que confirman la reserva, validan formularios o notifican errores de manera amigable.", bold_prefix="Feedback Visual al Usuario: ")

    add_h3("Flujo de Comunicación")
    add_p("El flujo de intercambio de datos se realiza bajo el protocolo HTTP/HTTPS utilizando formato JSON:")
    add_p("1. El usuario interactúa con el cliente React en el navegador (ej. selecciona fecha 15/12/2026, Turno Noche, 40 sillas y 4 tablones).")
    add_p("2. El frontend envía una solicitud HTTP GET/POST hacia el endpoint correspondiente de la API REST en el backend Node.js.")
    add_p("3. El backend verifica la autenticidad de la petición, valida la disponibilidad del turno y comprueba que exista stock suficiente para la utilería solicitada en PostgreSQL.")
    add_p("4. La base de datos PostgreSQL ejecuta la consulta transaccional y devuelve el resultado al backend.")
    add_p("5. El backend estructura la respuesta JSON (o genera el archivo PDF si se solicitó descarga de presupuesto) y la remite al frontend.")
    add_p("6. La interfaz de React procesa la respuesta, actualiza el estado visual del cotizador o dispara la descarga directa del documento PDF.")

    doc.add_page_break()

    # ==========================================
    # 5. TECNOLOGÍAS UTILIZADAS
    # ==========================================
    add_h1("Tecnologías Utilizadas")
    add_p("El sistema está construido enteramente sobre tecnologías de código abierto reconocidas por su madurez, soporte de la comunidad y rendimiento en entornos productivos:")

    add_h2("1. Backend (Lógica de Negocio y Servidor)")
    add_p("Herramientas y librerías que conforman la infraestructura del servidor API REST:")

    headers_b = ["Categoría", "Tecnología / Librería", "Propósito en el Sistema"]
    widths_b = [Cm(3.5), Cm(4.5), Cm(8.0)]
    rows_b = [
        ["Entorno", "Node.js (v20+ LTS)", "Entorno de ejecución asíncrono para JavaScript del lado del servidor."],
        ["Framework Web", "Express.js", "Construcción modular de la API REST, enrutamiento y middlewares."],
        ["Conexión a BD", "pg (node-postgres)", "Cliente oficial y pool de conexiones de alto rendimiento para PostgreSQL."],
        ["Seguridad", "JSON Web Token (JWT)", "Generación y verificación de tokens de acceso para sesiones del Administrador."],
        ["Cifrado", "Bcrypt.js", "Algoritmo de derivación de claves para hashing seguro de contraseñas."],
        ["Generación PDF", "PDFKit / jsPDF", "Renderizado vectorial y generación de presupuestos y vouchers de reserva."],
        ["Validación", "Express-Validator", "Sanitización y validación estricta de esquemas de datos entrantes."],
        ["Utilidades", "Cors & Dotenv", "Gestión de políticas de seguridad entre dominios y variables de configuración."],
    ]
    tbl_b = doc.add_table(rows=1, cols=3)
    style_table(tbl_b, widths_b, headers_b, rows_b)
    add_p("Tabla 1. Herramientas y dependencias del Backend.", space_after=10, align=WD_ALIGN_PARAGRAPH.CENTER)

    add_h2("2. Frontend (Interfaz de Usuario)")
    add_p("Herramientas y librerías que componen la interfaz web interactiva:")

    headers_f = ["Categoría", "Tecnología / Librería", "Propósito en el Sistema"]
    widths_f = [Cm(3.5), Cm(4.5), Cm(8.0)]
    rows_f = [
        ["Framework UI", "React (v18+)", "Construcción declarativa de la interfaz basada en componentes reutilizables."],
        ["Compilador / Bundler", "Vite", "Entorno de desarrollo ágil con recarga en caliente (HMR) y empaquetado veloz."],
        ["Estilos CSS", "Tailwind CSS", "Diseño responsivo utility-first, asegurando una estética visual profesional."],
        ["Iconografía", "Lucide React", "Iconos vectoriales limpios y coherentes para instalaciones y controles."],
        ["Cliente HTTP", "Axios", "Gestión simplificada de peticiones asíncronas y consumo de la API REST."],
        ["Calendario y Fechas", "FullCalendar / Day.js", "Visualización intuitiva de turnos por día, formateo de horarios y eventos."],
        ["Alertas / Modal", "SweetAlert2", "Notificaciones visuales amigables de confirmación y advertencias."],
        ["Generador PDF", "jsPDF & AutoTable", "Generación y descarga de documentos directamente en el navegador del cliente."],
    ]
    tbl_f = doc.add_table(rows=1, cols=3)
    style_table(tbl_f, widths_f, headers_f, rows_f)
    add_p("Tabla 2. Herramientas y dependencias del Frontend.", space_after=10, align=WD_ALIGN_PARAGRAPH.CENTER)

    add_h2("3. Motor de Base de Datos Relacional (PostgreSQL)")
    add_p("Herramientas asociadas a la gestión y persistencia de datos:")

    headers_db = ["Categoría", "Tecnología", "Propósito en el Sistema"]
    widths_db = [Cm(3.5), Cm(4.5), Cm(8.0)]
    rows_db = [
        ["Motor de BD", "PostgreSQL (v15 / v16)", "Base de datos relacional orientada a objetos con soporte nativo ACID."],
        ["Cliente de Gestión", "pgAdmin 4 / DBeaver", "Administración visual, ejecución de consultas SQL y auditoría de esquemas."],
        ["Tipos Especiales", "TIME, DATE, NUMERIC", "Gestión precisa de turnos horarios, fechas de eventos y montos de dinero."],
    ]
    tbl_db = doc.add_table(rows=1, cols=3)
    style_table(tbl_db, widths_db, headers_db, rows_db)
    add_p("Tabla 3. Herramientas de Base de Datos.", space_after=10, align=WD_ALIGN_PARAGRAPH.CENTER)

    add_h2("4. Uso de Inteligencia Artificial como Asistente de Ingeniería")
    add_p("Un pilar metodológico fundamental durante el desarrollo fue la adopción de herramientas de Inteligencia Artificial Generativa (IA), principalmente Google Gemini y ChatGPT. Estas tecnologías funcionaron como un copiloto de programación y arquitectura:")
    add_bullet("Asistencia en la normalización a 3ra Forma Normal (3FN), garantizando que las tablas de turnos, utilería, reservas y pagos tuvieran relaciones consistentes con claves foráneas e integridad referencial estricta.", bold_prefix="Modelado y Optimización de Base de Datos: ")
    add_bullet("Generación y revisión de consultas SQL transaccionales, evitando condiciones de carrera en la verificación simultánea de disponibilidad de fechas.", bold_prefix="Resolución de Bloqueos de Concurrencia: ")
    add_bullet("Sugerencia de patrones limpios para el cálculo interactivo en vivo de presupuestos en React y la estructuración de la API REST.", bold_prefix="Aceleración de Lógica en Frontend y Backend: ")
    add_bullet("Validación semántica y formateo formal de los requerimientos y el diccionario de datos bajo estándares de la universidad.", bold_prefix="Documentación Técnica Rigurosa: ")

    doc.add_page_break()

    # ==========================================
    # 6. REQUISITOS DEL SISTEMA
    # ==========================================
    add_h1("Requisitos del Sistema")

    add_h2("Requisitos Funcionales (RF)")
    add_p("Los requisitos funcionales determinan con precisión los comportamientos, servicios y transformaciones que el sistema debe ejecutar:")

    add_h3("RF1: Módulo de Presentación del Predio, Carrusel de Fotos e Instalaciones")
    add_bullet("El sistema debe presentar una sección visual detallada que exhiba todo lo que incluye el alquiler base en RomaEventos: pileta, baño de mujeres con 3 cubículos (ideal para familia) y una ducha, baño de varones por aparte, sector de asador con bacha, cancha de fútbol, terreno amplio para estacionamiento, 100 sillas, 5 tablones y 1 horno pizzero.", bold_prefix="RF1.1 (Exhibición de Comodidades y Equipamiento Base): ")
    add_bullet("El sistema debe detallar las especificaciones técnicas del predio: capacidad máxima permitida de asistentes, reglas de uso de la pileta y normas de convivencia.", bold_prefix="RF1.2 (Normas e Información): ")
    add_bullet("El sistema debe mostrar un carrusel interactivo de fotografías del predio gestionable dinámicamente desde el panel del Administrador.", bold_prefix="RF1.3 (Carrusel de Fotos Dinámico): ")

    add_h3("RF2: Módulo de Mobiliario Adicional Alquilable")
    add_bullet("El sistema debe disponer de un catálogo público de mobiliario adicional (sillas y tablones extra por sobre las 100 sillas y 5 tablones ya incluidos en el alquiler base) para los casos en que el cliente necesite mayor capacidad.", bold_prefix="RF2.1 (Catálogo de Adicionales): ")
    add_bullet("Cada producto adicional debe mostrar su descripción, foto ilustrativa y precio unitario actualizado.", bold_prefix="RF2.2 (Información de Precios): ")
    add_bullet("El sistema debe validar que la cantidad solicitada de cada ítem no supere el stock total físico registrado.", bold_prefix="RF2.3 (Control de Stock Máximo): ")

    add_h3("RF3: Módulo de Gestión de Turnos y Tarifas Dinámicas")
    add_bullet("El sistema debe estructurar el alquiler del quincho bajo un esquema de turnos predefinidos: Turno Mañana, Turno Tarde, Turno Noche y Jornada Completa.", bold_prefix="RF3.1 (Estructura de Turnos): ")
    add_bullet("El sistema debe permitir al Administrador editar los horarios de inicio y fin de cada turno según la temporada.", bold_prefix="RF3.2 (Horarios Editables): ")
    add_bullet("El sistema debe permitir al Administrador modificar el precio base de cada turno de forma independiente.", bold_prefix="RF3.3 (Tarifas Configurables): ")
    add_bullet("El sistema debe permitir activar o pausar temporalmente turnos específicos del calendario.", bold_prefix="RF3.4 (Estado de Turnos): ")

    add_h3("RF4: Módulo de Cotizador y Presupuestador Interactivo")
    add_bullet("El usuario debe poder seleccionar una fecha tentativa y un turno deseado, cargando automáticamente la tarifa base del quincho.", bold_prefix="RF4.1 (Selección de Fecha y Turno): ")
    add_bullet("El usuario debe poder seleccionar por unidad la cantidad de sillas o tablones adicionales mediante un control deslizante interactivo ('botón slider' / input de rango), permitiendo un ajuste suave y ágil con indicación visual de límites y stock disponible.", bold_prefix="RF4.2 (Selección Deslizante de Adicionales por Unidad): ")
    add_bullet("El sistema debe recalcular en tiempo real el costo del quincho, el subtotal por cada ítem adicional según la posición del slider y el monto total final estimado.", bold_prefix="RF4.3 (Cálculo en Vivo): ")
    add_bullet("El sistema debe calcular y mostrar el monto sugerido de seña inicial (30% del valor total) necesario para avanzar con la reserva.", bold_prefix="RF4.4 (Cálculo de Seña): ")

    add_h3("RF5: Módulo de Generación y Descarga de Presupuesto en PDF")
    add_bullet("El sistema debe permitir descargar instantáneamente un presupuesto formal con membrete de 'RomaEventos' en formato PDF sin necesidad de registrarse previamente.", bold_prefix="RF5.1 (Generación de PDF): ")
    add_bullet("El PDF emitido debe detallar: código de cotización, fecha del evento, turno y horario seleccionado, detalle pormenorizado de adicionales con precios unitarios y subtotales, monto total y monto de seña en efectivo requerida.", bold_prefix="RF5.2 (Contenido del Presupuesto): ")
    add_bullet("El presupuesto debe incluir un texto explícito de validez e información completa de las instalaciones y equipamiento incluido (pileta, baños diferenciados, asador c/ bacha, horno pizzero, cancha, estacionamiento, 100 sillas y 5 tablones).", bold_prefix="RF5.3 (Condiciones y Validez): ")

    add_h3("RF6: Módulo de Calendario de Disponibilidad y Turnos")
    add_bullet("El sistema debe proporcionar una vista de calendario interactivo mensual con estados diferenciados: Disponible (Verde), Pendiente (Ámbar), Ocupado / Reservado (Rojo) y En Mantenimiento (Gris).", bold_prefix="RF6.1 (Visualización de Estados): ")
    add_bullet("El sistema debe impedir la selección o reserva de cualquier turno que ya posea una reserva en estado 'PENDIENTE', 'OCUPADO' o 'RESERVADO'.", bold_prefix="RF6.2 (Bloqueo de Solapamiento): ")
    add_bullet("El sistema debe permitir al Administrador bloquear manualmente fechas o turnos específicos por razones de mantenimiento, uso particular o feriados cerrados.", bold_prefix="RF6.3 (Bloqueos Manuales): ")

    add_h3("RF7: Módulo de Solicitud de Reserva, Notificación por WhatsApp y Reglamento")
    add_bullet("El usuario debe poder formalizar la reserva completando sus datos de contacto: Nombre y Apellido, DNI (7-8 dígitos), Teléfono (sin letras, 10-13 dígitos) y Correo Electrónico válido, con validación instantánea campo por campo que impide avanzar hasta corregir un dato inválido.", bold_prefix="RF7.1 (Captura y Validación Instantánea de Datos del Cliente): ")
    add_bullet("El usuario debe indicar el tipo de evento social y la cantidad estimada de invitados.", bold_prefix="RF7.2 (Detalles del Evento): ")
    add_bullet("Antes de enviar la solicitud, el sistema debe presentar en pantalla el Reglamento de Uso y Convivencia de 'RomaEventos' con aceptación obligatoria mediante casilla de verificación (checkbox). El reglamento establece: 1) Los daños al predio o mobiliario corren por cuenta y cargo exclusivo del cliente; 2) Las cancelaciones deben notificarse con al menos 3 días (72 hs) de anticipación; 3) Se requiere un depósito de garantía reembolsable al check-in; 4) Cumplimiento estricto de los horarios de ingreso y salida del turno contratado.", bold_prefix="RF7.3 (Reglamento de Uso y Aceptación Obligatoria): ")
    add_bullet("Al confirmar la solicitud, el sistema genera y descarga automáticamente el Documento Oficial de Reserva en PDF con la información completa, y abre la notificación por WhatsApp con todos los detalles al número telefónico del dueño (3813156458), facilitando adjuntar el comprobante para coordinar el pago de la seña en efectivo.", bold_prefix="RF7.4 (Generación de Documento y Notificación Directa por WhatsApp al Dueño): ")
    add_bullet("La reserva se registra con estado inicial 'PENDIENTE' a la espera de que el cliente abone la seña (30%) en efectivo directamente al dueño o administrador.", bold_prefix="RF7.5 (Estado Inicial PENDIENTE y Seña en Efectivo): ")

    add_h3("RF8: Módulo de Administración, Control de Pendientes, Ocupación y Carrusel")
    add_bullet("El sistema debe requerir autenticación de usuarios con rol Administrador mediante credenciales seguras protegidas por JWT.", bold_prefix="RF8.1 (Acceso Seguro al Backoffice): ")
    add_bullet("El Administrador debe poder visualizar rápidamente todas las reservas en estado 'PENDIENTE' y filtrar por 'OCUPADO', 'RESERVADO', 'CANCELADA' y 'FINALIZADA'.", bold_prefix="RF8.2 (Monitoreo de Reservas Pendientes): ")
    add_bullet("El dueño o administrador, desde la lista de reservas pendientes, puede cambiar manualmente el estado a 'OCUPADO' (o 'RESERVADO' al cobrar la seña en efectivo), bloqueando automáticamente la fecha y el turno en el calendario para evitar que nadie más pueda reservarla.", bold_prefix="RF8.3 (Pase a OCUPADO y Bloqueo de Fecha): ")
    add_bullet("El Administrador debe poder gestionar (agregar, editar, ocultar o eliminar) las fotografías del carrusel público, además de modificar tarifas, horarios y stock adicional.", bold_prefix="RF8.4 (Gestión de Fotos del Carrusel y Tarifas): ")

    add_h3("RF9: Módulo de Reportes, Seguimiento de Eventos y Motivos de Rechazo")
    add_bullet("El sistema debe ofrecer un panel de reportes con contadores y filtros para dar seguimiento a eventos en curso, pendientes, realizados y rechazados/cancelados.", bold_prefix="RF9.1 (Seguimiento por Estado y Fechas): ")
    add_bullet("Al rechazar o cancelar una reserva, el Administrador debe registrar obligatoriamente el motivo del rechazo (ej. falta de pago de seña antes de la fecha límite).", bold_prefix="RF9.2 (Registro de Motivo de Rechazo): ")
    add_bullet("El sistema debe generar y descargar un Reporte de Seguimiento de Eventos en formato PDF.", bold_prefix="RF9.3 (Exportación a PDF): ")

    add_h3("RF10: Módulo de Administración de Caja (Ingresos, Roturas y Reposiciones)")
    add_bullet("Todo cobro de seña o saldo registrado en una reserva debe imputarse automáticamente como un ingreso en la tabla de caja.", bold_prefix="RF10.1 (Ingreso Automático desde Reservas): ")
    add_bullet("El Administrador debe poder registrar manualmente egresos por rotura de elementos, compras para reposición, mantenimiento y otros ingresos.", bold_prefix="RF10.2 (Registro de Gastos por Rotura y Reposición): ")
    add_bullet("El módulo debe calcular en tiempo real Total Cobrado, Total Gastos y Saldo Neto, con filtros por día, semana, mes, rango de fechas, tipo y categoría, y descarga en PDF.", bold_prefix="RF10.3 (Filtros y Cierre de Caja PDF): ")

    add_h3("RF11: Módulo de Backup y Restauración de Base de Datos")
    add_bullet("El Administrador debe poder descargar copias de seguridad de toda la base de datos o de tablas individuales en formato .SQL (compatible con PostgreSQL) y .JSON.", bold_prefix="RF11.1 (Exportación SQL/JSON): ")
    add_bullet("El panel debe permitir restaurar la base de datos cargando un archivo de respaldo .JSON ante eventuales fallas técnicas o incidentes de seguridad.", bold_prefix="RF11.2 (Restauración desde Backup): ")

    doc.add_page_break()

    # ==========================================
    # 7. REQUISITOS NO FUNCIONALES (RNF)
    # ==========================================
    add_h2("Requisitos No Funcionales (RNF)")
    add_p("Los requisitos no funcionales definen los criterios de calidad, rendimiento, seguridad y experiencia que rigen el comportamiento técnico de la plataforma:")

    add_h3("RNF1: Rendimiento y Eficiencia")
    add_bullet("El tiempo de respuesta de los endpoints de consulta de disponibilidad y catálogo no debe exceder los 1.5 segundos en condiciones normales de red.", bold_prefix="RNF1.1 (Tiempos de Respuesta): ")
    add_bullet("El cotizador interactivo en el frontend debe actualizar los cálculos y subtotales en menos de 100 milisegundos tras cada interacción del usuario.", bold_prefix="RNF1.2 (Reactividad en el Cliente): ")
    add_bullet("La generación y descarga de presupuestos o vouchers en PDF debe completarse en un lapso inferior a 3 segundos.", bold_prefix="RNF1.3 (Rendimiento del Motor PDF): ")

    add_h3("RNF2: Seguridad y Protección de Datos")
    add_bullet("Todas las contraseñas de los usuarios deben almacenarse de forma irreversible utilizando Bcrypt con un costo de salting no menor a 10 rondas.", bold_prefix="RNF2.1 (Cifrado de Credenciales): ")
    add_bullet("Las rutas protegidas del panel de administración deben requerir un token JWT firmado y no expirado en los encabezados HTTP Authorization.", bold_prefix="RNF2.2 (Protección de Endpoints): ")
    add_bullet("Todas las consultas a la base de datos PostgreSQL deben ejecutarse mediante sentencias parametrizadas, erradicando cualquier vulnerabilidad de inyección SQL.", bold_prefix="RNF2.3 (Prevención de Inyección SQL): ")
    add_bullet("Las entradas de texto provenientes de formularios deben ser sanitizadas en el servidor para neutralizar ataques XSS (Cross-Site Scripting).", bold_prefix="RNF2.4 (Sanitización de Entradas): ")

    add_h3("RNF3: Usabilidad y Diseño Responsive")
    add_bullet("La interfaz de usuario debe adaptarse fluidamente a dispositivos móviles (smartphones), tablets y pantallas de escritorio (enfoque Mobile-First).", bold_prefix="RNF3.1 (Diseño Responsivo): ")
    add_bullet("Los flujos de cotización y reserva deben poder completarse en un máximo de 3 pasos sencillos, sin exigir conocimientos técnicos avanzados ni registros engorrosos.", bold_prefix="RNF3.2 (Simplicidad de Uso): ")

    add_h3("RNF4: Integridad de Datos y Concurrencia Transaccional")
    add_bullet("Las operaciones de creación de reservas y actualización de disponibilidad deben ejecutarse dentro de transacciones SQL con nivel de aislamiento adecuado, garantizando propiedades ACID y evitando que dos usuarios reserven el mismo turno de forma concurrente.", bold_prefix="RNF4.1 (Transaccionalidad Estricta): ")
    add_bullet("El detalle de los adicionales de una reserva o presupuesto debe congelar el precio unitario histórico para proteger la cotización ante futuros cambios de tarifa.", bold_prefix="RNF4.2 (Consistencia Histórica): ")

    add_h3("RNF5: Disponibilidad y Mantenibilidad")
    add_bullet("El código del backend debe seguir una arquitectura por capas (Controladores, Servicios, Repositorios/Acceso a Datos y Rutas), facilitando la incorporación de nuevas funcionalidades sin afectar la lógica existente.", bold_prefix="RNF5.1 (Arquitectura Modular): ")

    add_h2("Descripción de Funciones y Restricciones por Rol")

    add_h3("Funciones Principales del Administrador:")
    add_bullet("Configurar y editar horarios de inicio/fin y precios base de los turnos (Mañana, Tarde, Noche, Día Completo).", bold_prefix="Módulo de Turnos y Horarios: ")
    add_bullet("Modificar stock total, precios unitarios y descripciones de las sillas, mesas y tablones.", bold_prefix="Módulo de Inventario de Mobiliario: ")
    add_bullet("Auditar todas las solicitudes de reserva, confirmar reservas tras verificar la seña, cancelar reservas por falta de pago o reprogramar fechas.", bold_prefix="Módulo de Gestión de Reservas: ")
    add_bullet("Registrar ingresos de dinero vinculados a una reserva (seña y saldo cancelatorio) con comprobante.", bold_prefix="Módulo de Pagos: ")
    add_bullet("Inhabilitar turnos o días completos por tareas de mantenimiento de pileta, desinfección o uso personal.", bold_prefix="Módulo de Bloqueos de Calendario: ")

    add_h3("Restricciones del Rol Administrador:")
    add_p("El Administrador tiene acceso total a los datos operativos del sistema. Su única restricción operativa radica en el cumplimiento de las reglas de integridad de la base de datos: no puede eliminar productos o turnos que tengan reservas históricas asociadas (en su lugar, debe desactivarlos para mantener la integridad referencial).")

    add_h3("Funciones y Privilegios del Rol Cliente / Visitante:")
    add_bullet("Acceso libre al portal web informativo (comodidades, pileta, cancha de fútbol, asador y baños).", bold_prefix="Exploración Pública: ")
    add_bullet("Uso ilimitado del cotizador interactivo para armar presupuestos personalizados en tiempo real.", bold_prefix="Cotización Instantánea: ")
    add_bullet("Generación y descarga inmediata del presupuesto oficial en formato PDF.", bold_prefix="Descarga de Documentos: ")
    add_bullet("Consulta en vivo del calendario de disponibilidad por turnos.", bold_prefix="Consulta de Disponibilidad: ")
    add_bullet("Envío de solicitudes de pre-reserva completando datos básicos de contacto.", bold_prefix="Solicitud de Reserva: ")
    add_p("Restricción del Cliente: No posee acceso a paneles de gestión, no puede modificar precios ni turnos, ni tiene visibilidad sobre los datos personales de otros clientes que hayan reservado.")

    doc.add_page_break()

    # ==========================================
    # 8. MODELO DE DATOS Y BASE DE DATOS (POSTGRESQL)
    # ==========================================
    add_h1("Modelo de Datos y Base de Datos (PostgreSQL)")

    add_h2("Justificación Técnica del Modelo Relacional en PostgreSQL")
    add_p("Para este sistema se seleccionó PostgreSQL como motor de base de datos relacional debido a sus características superiores en:")
    add_bullet("El ciclo de alquiler de salones y turnos exige garantías estrictas de consistencia. Dos solicitudes concurrentes jamás deben poder confirmar el mismo turno en la misma fecha.", bold_prefix="Cumplimiento Integral de Estándares ACID: ")
    add_bullet("Permite definir restricciones FOREIGN KEY con reglas ON DELETE RESTRICT y ON DELETE CASCADE, resguardando la trazabilidad de las reservas y sus detalles.", bold_prefix="Integridad Referencial Nativa: ")
    add_bullet("PostgreSQL cuenta con tipos de datos altamente especializados como TIME y DATE para la gestión horaria de turnos, y DECIMAL/NUMERIC(10,2) para operaciones monetarias sin pérdida de precisión por redondeo flotante.", bold_prefix="Tipos de Datos Especializados: ")

    add_h2("Diccionario de Datos Detallado (8 Tablas Relacionales)")
    add_p("A continuación se describen las 8 tablas relacionales que componen el esquema normalizado en Tercera Forma Normal (3FN):")

    # Tabla 1: usuarios
    add_h3("Tabla 1: usuarios (Administradores y Clientes del Sistema)")
    headers_t1 = ["Campo", "Tipo de Dato", "Restricción", "Descripción"]
    widths_t = [Cm(3.2), Cm(3.2), Cm(3.2), Cm(6.4)]
    rows_t1 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único incremental del usuario."],
        ["nombre", "VARCHAR(100)", "NOT NULL", "Nombre y apellido completo del usuario."],
        ["email", "VARCHAR(150)", "UNIQUE, NOT NULL", "Correo electrónico único para contacto o login."],
        ["password_hash", "VARCHAR(255)", "NOT NULL", "Contraseña encriptada mediante algoritmo Bcrypt."],
        ["telefono", "VARCHAR(30)", "NULL", "Número telefónico o de WhatsApp de contacto."],
        ["dni", "VARCHAR(20)", "NULL", "Documento Nacional de Identidad del usuario."],
        ["rol", "VARCHAR(20)", "CHECK (ADMIN, CLIENTE)", "Rol del usuario para autorización de rutas."],
        ["created_at", "TIMESTAMPTZ", "DEFAULT NOW()", "Fecha y hora de registro del usuario."],
    ]
    tbl_t1 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t1, widths_t, headers_t1, rows_t1)
    add_p("Tabla 4. Diccionario de datos de la tabla usuarios.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Tabla 2: turnos
    add_h3("Tabla 2: turnos (Configuración de Horarios y Tarifas Base del Quincho)")
    rows_t2 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único incremental del turno."],
        ["nombre", "VARCHAR(50)", "NOT NULL", "Nombre del turno (Mañana, Tarde, Noche, Día Completo)."],
        ["hora_inicio", "TIME", "NOT NULL", "Horario de inicio del turno (editable por el Admin)."],
        ["hora_fin", "TIME", "NOT NULL", "Horario de culminación del turno (editable por el Admin)."],
        ["precio_base", "DECIMAL(10,2)", "NOT NULL", "Tarifa base de alquiler del quincho para ese turno."],
        ["descripcion", "VARCHAR(255)", "NULL", "Detalle de los servicios u horarios del turno."],
        ["activo", "BOOLEAN", "DEFAULT TRUE", "Indica si el turno está habilitado para ser reservado."],
    ]
    tbl_t2 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t2, widths_t, headers_t1, rows_t2)
    add_p("Tabla 5. Diccionario de datos de la tabla turnos.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Tabla 3: productos_adicionales
    add_h3("Tabla 3: productos_adicionales (Mobiliario y Utilería Alquilable)")
    rows_t3 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único incremental del producto."],
        ["nombre", "VARCHAR(100)", "NOT NULL", "Nombre del ítem (Sillas, Mesas, Tablones, Vajilla)."],
        ["descripcion", "TEXT", "NULL", "Detalle de materiales, capacidad o especificaciones."],
        ["precio_unitario", "DECIMAL(10,2)", "NOT NULL", "Costo unitario por alquilar este elemento."],
        ["stock_total", "INT", "NOT NULL, DEFAULT 0", "Cantidad total física disponible en el establecimiento."],
        ["imagen_url", "VARCHAR(255)", "NULL", "Ruta o URL de la fotografía ilustrativa."],
        ["activo", "BOOLEAN", "DEFAULT TRUE", "Estado de visibilidad en el catálogo público."],
    ]
    tbl_t3 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t3, widths_t, headers_t1, rows_t3)
    add_p("Tabla 6. Diccionario de datos de la tabla productos_adicionales.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Tabla 4: reservas
    add_h3("Tabla 4: reservas (Registro Central de Alquileres de Eventos)")
    rows_t4 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único incremental de la reserva."],
        ["codigo_reserva", "VARCHAR(20)", "UNIQUE, NOT NULL", "Código alfanumérico identificador único (ej. 'RES-2026-8941')."],
        ["usuario_id", "INT", "FK -> usuarios(id)", "Referencia al cliente que realiza la reserva."],
        ["turno_id", "INT", "FK -> turnos(id)", "Referencia al turno seleccionado."],
        ["fecha_evento", "DATE", "NOT NULL", "Fecha en la que tendrá lugar el evento social."],
        ["tipo_evento", "VARCHAR(50)", "NOT NULL", "Cumpleaños, Bautismo, Reunión familiar, Baile, etc."],
        ["cantidad_personas", "INT", "NOT NULL", "Número estimado de asistentes."],
        ["total_quincho", "DECIMAL(10,2)", "NOT NULL", "Monto histórico cobrado por el turno del quincho."],
        ["total_adicionales", "DECIMAL(10,2)", "DEFAULT 0.00", "Suma de todos los ítems de utilería solicitados."],
        ["total_general", "DECIMAL(10,2)", "NOT NULL", "Monto total acordado (quincho + adicionales)."],
        ["monto_sena", "DECIMAL(10,2)", "DEFAULT 0.00", "Monto de la seña pagada en efectivo al dueño."],
        ["estado", "VARCHAR(30)", "CHECK (PENDIENTE...)", "PENDIENTE, OCUPADO, RESERVADO, CONFIRMADA, RECHAZADA, CANCELADA, FINALIZADA."],
        ["motivo_rechazo", "TEXT", "NULL", "Motivo obligatorio cuando la reserva es rechazada o cancelada."],
        ["fecha_limite_sena", "DATE", "NULL", "Fecha límite estipulada para abonar la seña."],
        ["observaciones", "TEXT", "NULL", "Aclaraciones especiales del cliente o del administrador."],
        ["created_at", "TIMESTAMPTZ", "DEFAULT NOW()", "Fecha y hora en que se originó la reserva."],
    ]
    tbl_t4 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t4, widths_t, headers_t1, rows_t4)
    add_p("Tabla 7. Diccionario de datos de la tabla reservas.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Tabla 5: detalle_reserva_adicionales
    add_h3("Tabla 5: detalle_reserva_adicionales (Mobiliario Asignado por Reserva)")
    rows_t5 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único incremental del renglón de detalle."],
        ["reserva_id", "INT", "FK -> reservas(id)", "Clave foránea con borrado en cascada (ON DELETE CASCADE)."],
        ["producto_id", "INT", "FK -> productos...(id)", "Clave foránea hacia el producto con borrado restringido."],
        ["cantidad", "INT", "NOT NULL, CHECK (>0)", "Cantidad de unidades reservadas de ese ítem."],
        ["precio_unitario_historico", "DECIMAL(10,2)", "NOT NULL", "Precio unitario pactado al momento de la reserva."],
        ["subtotal", "DECIMAL(10,2)", "NOT NULL", "Cálculo exacto: (cantidad * precio_unitario_historico)."],
    ]
    tbl_t5 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t5, widths_t, headers_t1, rows_t5)
    add_p("Tabla 8. Diccionario de datos de la tabla detalle_reserva_adicionales.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Tabla 6: pagos
    add_h3("Tabla 6: pagos (Registro de Transacciones de Señas y Cancelaciones)")
    rows_t6 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único incremental del pago."],
        ["reserva_id", "INT", "FK -> reservas(id)", "Referencia a la reserva a la cual se imputa el pago."],
        ["monto", "DECIMAL(10,2)", "NOT NULL", "Monto de dinero recibido en la transacción."],
        ["metodo_pago", "VARCHAR(50)", "NOT NULL", "TRANSFERENCIA, EFECTIVO, MERCADO_PAGO."],
        ["comprobante_ref", "VARCHAR(100)", "NULL", "Número de operación bancaria o referencia de pago."],
        ["fecha_pago", "DATE", "DEFAULT CURRENT_DATE", "Fecha en que se acreditó el pago."],
        ["estado", "VARCHAR(20)", "CHECK (APROBADO...)", "PENDIENTE, APROBADO, RECHAZADO."],
        ["notas", "TEXT", "NULL", "Observaciones del administrador sobre el pago."],
    ]
    tbl_t6 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t6, widths_t, headers_t1, rows_t6)
    add_p("Tabla 9. Diccionario de datos de la tabla pagos.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Tabla 7: bloqueos_calendario
    add_h3("Tabla 7: bloqueos_calendario (Inhabilitación Manual de Fechas y Turnos)")
    rows_t7 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único incremental del bloqueo."],
        ["fecha", "DATE", "NOT NULL", "Fecha que permanecerá inhabilitada."],
        ["turno_id", "INT", "FK -> turnos(id)", "Turno específico bloqueado (o NULL para día entero)."],
        ["motivo", "VARCHAR(255)", "NOT NULL", "Razón: Limpieza de pileta, mantenimiento, evento privado."],
        ["usuario_id", "INT", "FK -> usuarios(id)", "Administrador que ordenó el bloqueo del turno."],
        ["created_at", "TIMESTAMPTZ", "DEFAULT NOW()", "Registro de fecha y hora en que se creó el bloqueo."],
    ]
    tbl_t7 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t7, widths_t, headers_t1, rows_t7)
    add_p("Tabla 10. Diccionario de datos de la tabla bloqueos_calendario.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Tabla 8: presupuestos
    add_h3("Tabla 8: presupuestos (Cotizaciones Guardadas con Validez)")
    rows_t8 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único incremental del presupuesto."],
        ["codigo_presupuesto", "VARCHAR(20)", "UNIQUE, NOT NULL", "Código alfanumérico para el PDF (ej. 'COT-2026-4412')."],
        ["cliente_nombre", "VARCHAR(100)", "NOT NULL", "Nombre del interesado en la cotización."],
        ["cliente_email", "VARCHAR(150)", "NOT NULL", "Correo electrónico donde se remitió el presupuesto."],
        ["cliente_telefono", "VARCHAR(30)", "NULL", "Teléfono de contacto del cliente."],
        ["fecha_evento", "DATE", "NOT NULL", "Fecha tentativa cotizada para el evento."],
        ["turno_id", "INT", "FK -> turnos(id)", "Turno consultado."],
        ["total_quincho", "DECIMAL(10,2)", "NOT NULL", "Monto base del quincho en esa fecha/turno."],
        ["total_adicionales", "DECIMAL(10,2)", "DEFAULT 0.00", "Total del mobiliario incluido en la cotización."],
        ["total_general", "DECIMAL(10,2)", "NOT NULL", "Suma total estimada del evento."],
        ["valido_hasta", "DATE", "NOT NULL", "Fecha límite hasta la cual se respeta la cotización."],
        ["created_at", "TIMESTAMPTZ", "DEFAULT NOW()", "Fecha y hora de confección del presupuesto."],
    ]
    tbl_t8 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t8, widths_t, headers_t1, rows_t8)
    add_p("Tabla 11. Diccionario de datos de la tabla presupuestos.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Tabla 9: detalle_presupuesto_adicionales
    add_h3("Tabla 9: detalle_presupuesto_adicionales (Detalle de Mobiliario Cotizado)")
    rows_t9 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único del ítem presupuestado."],
        ["presupuesto_id", "INT", "FK -> presupuestos(id)", "Clave foránea con borrado en cascada."],
        ["producto_id", "INT", "FK -> productos...(id)", "Clave foránea al producto mobiliario cotizado."],
        ["cantidad", "INT", "NOT NULL, CHECK (>0)", "Cantidad de unidades cotizadas."],
        ["precio_unitario_historico", "DECIMAL(10,2)", "NOT NULL", "Precio unitario vigente al momento de emitir la cotización."],
        ["subtotal", "DECIMAL(10,2)", "NOT NULL", "Subtotal: (cantidad * precio_unitario_historico)."],
    ]
    tbl_t9 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t9, widths_t, headers_t1, rows_t9)
    add_p("Tabla 12. Diccionario de datos de la tabla detalle_presupuesto_adicionales.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Tabla 10: fotos_carrusel
    add_h3("Tabla 10: fotos_carrusel (Galería de Fotos del Carrusel)")
    rows_t10 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único incremental de la fotografía."],
        ["titulo", "VARCHAR(150)", "NOT NULL", "Título mostrado en el carrusel público."],
        ["descripcion", "TEXT", "NULL", "Descripción breve del sector mostrado."],
        ["imagen_url", "TEXT", "NOT NULL", "Ruta/URL o imagen codificada para el carrusel."],
        ["orden", "INT", "DEFAULT 0", "Orden visual de aparición en la galería."],
        ["activo", "BOOLEAN", "DEFAULT TRUE", "Indica si la foto se muestra públicamente."],
    ]
    tbl_t10 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t10, widths_t, headers_t1, rows_t10)
    add_p("Tabla 13. Diccionario de datos de la tabla fotos_carrusel.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Tabla 11: movimientos_caja
    add_h3("Tabla 11: movimientos_caja (Administración de Caja, Roturas y Reposición)")
    rows_t11 = [
        ["id", "SERIAL", "PRIMARY KEY", "Identificador único incremental del movimiento."],
        ["tipo", "VARCHAR(20)", "CHECK (INGRESO, EGRESO)", "Indica si el movimiento suma o resta a la caja."],
        ["categoria", "VARCHAR(50)", "NOT NULL", "SENA_RESERVA, SALDO_EVENTO, GASTO_ROTURA, COMPRA_REPOSICION, etc."],
        ["descripcion", "TEXT", "NOT NULL", "Detalle del cobro, rotura o compra de reposición."],
        ["monto", "DECIMAL(12,2)", "NOT NULL, CHECK (>0)", "Importe monetario del movimiento."],
        ["metodo_pago", "VARCHAR(40)", "DEFAULT EFECTIVO", "EFECTIVO, TRANSFERENCIA, MERCADO_PAGO, OTRO."],
        ["reserva_id", "INT", "FK -> reservas(id)", "Referencia opcional a la reserva que originó el ingreso."],
        ["fecha_movimiento", "DATE", "DEFAULT CURRENT_DATE", "Fecha contable del movimiento."],
        ["usuario_id", "INT", "FK -> usuarios(id)", "Administrador que registró el movimiento."],
    ]
    tbl_t11 = doc.add_table(rows=1, cols=4)
    style_table(tbl_t11, widths_t, headers_t1, rows_t11)
    add_p("Tabla 14. Diccionario de datos de la tabla movimientos_caja.", space_after=8, align=WD_ALIGN_PARAGRAPH.CENTER)

    doc.add_page_break()

    # ==========================================
    # 9. DIAGRAMA ENTIDAD-RELACIÓN Y CARDINALIDADES
    # ==========================================
    add_h2("Diagrama Entidad-Relación y Cardinalidades")
    add_p("El modelo relacional exhibe una arquitectura estrictamente normalizada con las siguientes relaciones clave:")
    add_bullet("Un usuario (cliente) puede registrar de 0 a muchas reservas a lo largo del tiempo. Cada reserva corresponde a un único usuario titular.", bold_prefix="usuarios (1) a reservas (N): ")
    add_bullet("Un turno configurable (Mañana, Tarde, Noche, Día Completo) puede aplicarse a múltiples reservas en distintas fechas. Cada reserva se vincula a un turno determinado.", bold_prefix="turnos (1) a reservas (N): ")
    add_bullet("Una reserva puede requerir múltiples productos adicionales (sillas, mesas, tablones), y un producto puede ser solicitado en múltiples reservas. Esta relación muchos a muchos se resuelve mediante la tabla asociativa 'detalle_reserva_adicionales', que además congela el precio histórico para resguardar la consistencia contractual.", bold_prefix="reservas (N) a productos_adicionales (M): ")
    add_bullet("Una reserva confirmada puede recibir uno o varios pagos (seña preventiva y posterior cancelación del saldo pendiente). Cada pago pertenece unívocamente a una reserva.", bold_prefix="reservas (1) a pagos (N): ")
    add_bullet("El administrador puede bloquear uno o varios turnos en fechas específicas para mantenimiento de pileta o uso privado.", bold_prefix="turnos (1) a bloqueos_calendario (N): ")
    add_bullet("Permite almacenar cotizaciones formales emitidas a los clientes con una validez temporal y detalle de mobiliario, sirviendo de respaldo fidedigno para el documento PDF generado.", bold_prefix="presupuestos (1) a detalle_presupuesto_adicionales (N): ")

    add_h2("Scripts DDL SQL para Creación de Base de Datos en PostgreSQL")
    add_p("A continuación se presenta el script DDL nativo para PostgreSQL que crea las tablas con sus respectivas restricciones de clave primaria, clave foránea y tipos de datos normalizados:")

    sql_ddl = """-- ============================================================================
-- BASE DE DATOS: gestion_quincho_eventos
-- MOTOR: PostgreSQL 15+
-- AUTOR: Elisa Micaela Ferreyra - Habilitación Profesional 2026 (UTN-FRT)
-- ============================================================================

-- 1. TABLA: usuarios
CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    telefono VARCHAR(30),
    dni VARCHAR(20),
    rol VARCHAR(20) NOT NULL DEFAULT 'CLIENTE' CHECK (rol IN ('ADMIN', 'CLIENTE')),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. TABLA: turnos (Horarios y tarifas configurables por el Administrador)
CREATE TABLE turnos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    precio_base DECIMAL(10,2) NOT NULL CHECK (precio_base >= 0),
    descripcion VARCHAR(255),
    activo BOOLEAN DEFAULT TRUE
);

-- 3. TABLA: productos_adicionales (Mobiliario y utilería alquilable)
CREATE TABLE productos_adicionales (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    precio_unitario DECIMAL(10,2) NOT NULL CHECK (precio_unitario >= 0),
    stock_total INT NOT NULL DEFAULT 0 CHECK (stock_total >= 0),
    imagen_url VARCHAR(255),
    activo BOOLEAN DEFAULT TRUE
);

-- 4. TABLA: reservas (Registro central de eventos)
CREATE TABLE reservas (
    id SERIAL PRIMARY KEY,
    codigo_reserva VARCHAR(20) UNIQUE NOT NULL,
    usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    turno_id INT NOT NULL REFERENCES turnos(id) ON DELETE RESTRICT,
    fecha_evento DATE NOT NULL,
    tipo_evento VARCHAR(50) NOT NULL,
    cantidad_personas INT NOT NULL CHECK (cantidad_personas > 0),
    total_quincho DECIMAL(10,2) NOT NULL CHECK (total_quincho >= 0),
    total_adicionales DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (total_adicionales >= 0),
    total_general DECIMAL(10,2) NOT NULL CHECK (total_general >= 0),
    monto_sena DECIMAL(10,2) DEFAULT 0.00 CHECK (monto_sena >= 0),
    estado VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE' 
        CHECK (estado IN ('PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA', 'CANCELADA', 'RECHAZADA', 'FINALIZADA')),
    motivo_rechazo TEXT,
    fecha_limite_sena DATE,
    fecha_rechazo TIMESTAMPTZ,
    observaciones TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. TABLA: detalle_reserva_adicionales (Mobiliario asignado a cada reserva)
CREATE TABLE detalle_reserva_adicionales (
    id SERIAL PRIMARY KEY,
    reserva_id INT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
    producto_id INT NOT NULL REFERENCES productos_adicionales(id) ON DELETE RESTRICT,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario_historico DECIMAL(10,2) NOT NULL CHECK (precio_unitario_historico >= 0),
    subtotal DECIMAL(10,2) NOT NULL CHECK (subtotal >= 0)
);

-- 6. TABLA: pagos (Registro de señas en efectivo y cancelaciones)
CREATE TABLE pagos (
    id SERIAL PRIMARY KEY,
    reserva_id INT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
    monto DECIMAL(10,2) NOT NULL CHECK (monto > 0),
    metodo_pago VARCHAR(50) NOT NULL CHECK (metodo_pago IN ('EFECTIVO', 'TRANSFERENCIA', 'MERCADO_PAGO')),
    comprobante_ref VARCHAR(100),
    fecha_pago DATE NOT NULL DEFAULT CURRENT_DATE,
    estado VARCHAR(20) NOT NULL DEFAULT 'APROBADO' CHECK (estado IN ('PENDIENTE', 'APROBADO', 'RECHAZADO')),
    notas TEXT
);

-- 7. TABLA: bloqueos_calendario (Mantenimiento o indisponibilidad)
CREATE TABLE bloqueos_calendario (
    id SERIAL PRIMARY KEY,
    fecha DATE NOT NULL,
    turno_id INT REFERENCES turnos(id) ON DELETE CASCADE,
    motivo VARCHAR(255) NOT NULL,
    usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. TABLA: presupuestos (Cotizaciones previas)
CREATE TABLE presupuestos (
    id SERIAL PRIMARY KEY,
    codigo_presupuesto VARCHAR(20) UNIQUE NOT NULL,
    cliente_nombre VARCHAR(100) NOT NULL,
    cliente_email VARCHAR(150) NOT NULL,
    cliente_telefono VARCHAR(30),
    fecha_evento DATE NOT NULL,
    turno_id INT NOT NULL REFERENCES turnos(id) ON DELETE RESTRICT,
    total_quincho DECIMAL(10,2) NOT NULL CHECK (total_quincho >= 0),
    total_adicionales DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (total_adicionales >= 0),
    total_general DECIMAL(10,2) NOT NULL CHECK (total_general >= 0),
    valido_hasta DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. TABLA: detalle_presupuesto_adicionales (Detalle de mobiliario presupuestado)
CREATE TABLE detalle_presupuesto_adicionales (
    id SERIAL PRIMARY KEY,
    presupuesto_id INT NOT NULL REFERENCES presupuestos(id) ON DELETE CASCADE,
    producto_id INT NOT NULL REFERENCES productos_adicionales(id) ON DELETE RESTRICT,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario_historico DECIMAL(10,2) NOT NULL CHECK (precio_unitario_historico >= 0),
    subtotal DECIMAL(10,2) NOT NULL CHECK (subtotal >= 0)
);

-- 10. TABLA: fotos_carrusel
CREATE TABLE fotos_carrusel (
    id SERIAL PRIMARY KEY,
    titulo VARCHAR(150) NOT NULL,
    descripcion TEXT,
    imagen_url TEXT NOT NULL,
    orden INT NOT NULL DEFAULT 0,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. TABLA: movimientos_caja
CREATE TABLE movimientos_caja (
    id SERIAL PRIMARY KEY,
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('INGRESO', 'EGRESO')),
    categoria VARCHAR(50) NOT NULL,
    descripcion TEXT NOT NULL,
    monto DECIMAL(12,2) NOT NULL CHECK (monto > 0),
    metodo_pago VARCHAR(40) NOT NULL DEFAULT 'EFECTIVO',
    reserva_id INT REFERENCES reservas(id) ON DELETE SET NULL,
    fecha_movimiento DATE NOT NULL DEFAULT CURRENT_DATE,
    usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Índices de optimización de consultas frecuentes
CREATE INDEX idx_reservas_fecha_turno ON reservas(fecha_evento, turno_id);
CREATE INDEX idx_bloqueos_fecha ON bloqueos_calendario(fecha);
CREATE INDEX idx_reservas_codigo ON reservas(codigo_reserva);
CREATE INDEX idx_caja_fecha ON movimientos_caja(fecha_movimiento);"""

    add_code_block(sql_ddl)

    add_h2("Scripts DML para Carga de Datos Semilla (Seed Data Inicial)")
    add_p("Script de inserción con los turnos base configurables por el administrador, el inventario inicial de mobiliario y las credenciales por defecto del Administrador:")

    sql_dml = """-- Inserción de turnos base iniciales (Horarios y tarifas por defecto)
INSERT INTO turnos (nombre, hora_inicio, hora_fin, precio_base, descripcion, activo) VALUES
('Turno Mañana', '09:00:00', '14:00:00', 45000.00, 'Ideal para almuerzos familiares y cumpleaños infantiles. Incluye pileta, asador y cancha.', TRUE),
('Turno Tarde', '15:00:00', '21:00:00', 60000.00, 'Tarde completa de pileta, merienda y actividades al aire libre con cancha de fútbol.', TRUE),
('Turno Noche', '21:30:00', '05:00:00', 85000.00, 'Fiestas nocturnas, peñas y bailes sociales. Asador iluminado y parque parquizado.', TRUE),
('Jornada Completa', '10:00:00', '02:00:00', 140000.00, 'Uso exclusivo durante todo el día y noche para grandes celebraciones.', TRUE);

-- Inserción de mobiliario adicional alquilable (extra sobre las 100 sillas y 5 tablones ya incluidos)
INSERT INTO productos_adicionales (nombre, descripcion, precio_unitario, stock_total, activo) VALUES
('Sillas Plásticas Reforzadas (extra sobre las 100 incluidas)', 'Sillas apilables adicionales a las 100 incluidas en el alquiler base.', 450.00, 100, TRUE),
('Tablones de Madera (extra sobre los 5 incluidos)', 'Tablones adicionales a los 5 tablones incluidos en el alquiler base.', 3800.00, 15, TRUE);

-- Inserción del Usuario Administrador / Dueño por defecto (Contraseña: Admin2026!)
INSERT INTO usuarios (nombre, email, password_hash, telefono, dni, rol) VALUES
('Dueño RomaEventos', 'admin@romaeventos.com', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQmG6W6DFv2h1j8mK10fC', '3813156458', '35123456', 'ADMIN');"""

    add_code_block(sql_dml)

    # Save to output file
    doc.save(output_filename)
    print(f"Document successfully created and saved at: {output_filename}")

if __name__ == "__main__":
    out_file = sys.argv[1] if len(sys.argv) > 1 else "FerreyraElisaMicaela_HabProfesional_Completo.docx"
    create_full_document(out_file)
