function crearHistorialPdf(jsPDF, historial, generado = new Date()) {
    const doc = new jsPDF({ format: 'a4', unit: 'mm', compress: true });
    const ancho = doc.internal.pageSize.getWidth();
    const alto = doc.internal.pageSize.getHeight();
    const margen = 18;
    const anchoTabla = ancho - 2 * margen;
    const inicioPagina = 28;
    const finPagina = alto - 21;
    const altoTituloTabla = 8;
    const altoCabecera = 8;
    const altoLinea = 4.2;
    const relleno = 2.4;
    const tinta = '#22382E';
    const gris = '#465B50';
    const linea = '#D1D9CD';
    const verde = '#284B3E';
    const fechaEmision = new Intl.DateTimeFormat('es-CL', {
        day: '2-digit', month: '2-digit', year: 'numeric'
    }).format(generado);
    const fecha = valor => {
        const partes = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(valor ?? '');
        return partes ? `${partes[3]}-${partes[2]}-${partes[1]}${partes[4] ? `\n${partes[4]}` : ''}` : 'Sin fecha';
    };
    let y;

    function estilo(tamano, color = tinta, peso = 'normal') {
        doc.setFont('helvetica', peso);
        doc.setFontSize(tamano);
        doc.setTextColor(color);
    }

    function separador(posicion) {
        doc.setDrawColor(linea);
        doc.setLineWidth(0.2);
        doc.line(margen, posicion, ancho - margen, posicion);
    }

    function cabecera() {
        estilo(11, verde, 'bold');
        doc.text('MiSalud', margen, 16);
        estilo(9, gris);
        doc.text(`Emitido el ${fechaEmision}`, ancho - margen, 16, { align: 'right' });
        separador(20);
        y = inicioPagina;
    }

    function nuevaPagina() {
        doc.addPage();
        cabecera();
    }

    function cabeceraTabla(titulo, columnas, continuacion = false) {
        estilo(12, tinta, 'bold');
        doc.text(continuacion ? `${titulo} (continuación)` : titulo, margen, y + 4.5);
        y += altoTituloTabla;
        doc.setFillColor('#E5EDE2');
        doc.rect(margen, y, anchoTabla, altoCabecera, 'F');
        estilo(9, verde, 'bold');
        let x = margen;
        for (const [etiqueta, anchoColumna] of columnas) {
            doc.text(etiqueta, x + relleno, y + 5.1);
            x += anchoColumna;
        }
        y += altoCabecera;
    }

    function tabla(titulo, columnas, filas) {
        if (filas.length === 0) {
            if (y + 13 > finPagina) nuevaPagina();
            estilo(12, tinta, 'bold');
            doc.text(titulo, margen, y + 4.5);
            estilo(9.5, gris);
            doc.text('Sin registros.', margen, y + 11);
            y += 21;
            return;
        }

        function prepararFila(fila) {
            estilo(9.5);
            return fila.map((valor, indice) => doc.splitTextToSize(
                String(valor || '—'), columnas[indice][1] - 2 * relleno
            ));
        }

        const altoEncabezado = altoTituloTabla + altoCabecera;
        const capacidadDesde = posicion => Math.floor((finPagina - posicion - 2 * relleno) / altoLinea);
        const capacidadEnPaginaNueva = capacidadDesde(inicioPagina + altoEncabezado);
        const primeraFila = prepararFila(filas[0]);
        const lineasPrimeraFila = Math.max(...primeraFila.map(celda => celda.length));
        const minimoPrimeraFila = lineasPrimeraFila <= capacidadEnPaginaNueva ? lineasPrimeraFila : 1;
        if (capacidadDesde(y + altoEncabezado) < minimoPrimeraFila) nuevaPagina();
        cabeceraTabla(titulo, columnas);

        for (const [indiceFila, fila] of filas.entries()) {
            const celdas = indiceFila === 0 ? primeraFila : prepararFila(fila);
            estilo(9.5);
            const totalLineas = Math.max(...celdas.map(celda => celda.length));
            let inicio = 0;

            while (inicio < totalLineas) {
                let disponibles = capacidadDesde(y);
                const restantes = totalLineas - inicio;
                if (disponibles < 1 || (inicio === 0 && restantes > disponibles && restantes <= capacidadEnPaginaNueva)) {
                    nuevaPagina();
                    cabeceraTabla(titulo, columnas, true);
                    disponibles = capacidadEnPaginaNueva;
                    estilo(9.5);
                }

                const cantidad = Math.min(restantes, disponibles);
                let x = margen;
                for (let columna = 0; columna < celdas.length; columna++) {
                    const texto = celdas[columna].slice(inicio, inicio + cantidad);
                    texto.forEach((renglon, indice) => {
                        doc.text(renglon, x + relleno, y + relleno + 3 + indice * altoLinea);
                    });
                    x += columnas[columna][1];
                }
                y += 2 * relleno + cantidad * altoLinea;
                separador(y);
                inicio += cantidad;
            }
        }
        y += 8;
    }

    const porFecha = (a, b) => String(b.fecha ?? '').localeCompare(String(a.fecha ?? ''));

    const { nombre, desde, hasta } = historial.alcance ?? {};
    const titulo = nombre ? 'Historial de salud individual' : 'Historial de salud familiar';
    const periodo = desde && hasta ? `${fecha(desde)} a ${fecha(hasta)}`
        : desde ? `Desde el ${fecha(desde)}` : hasta ? `Hasta el ${fecha(hasta)}` : 'Todas las fechas';
    doc.setProperties({ title: titulo, author: 'MiSalud' });
    cabecera();
    estilo(21, tinta, 'bold');
    doc.text(titulo, margen, y + 5);
    estilo(10.5, gris);
    const destinatario = doc.splitTextToSize(nombre ? `Integrante: ${nombre}` : 'Toda la familia', anchoTabla).slice(0, 5);
    doc.text(destinatario, margen, y + 12);
    doc.text(periodo, margen, y + 14 + destinatario.length * altoLinea);
    y += 23 + destinatario.length * altoLinea;

    tabla('Grupo familiar', [['Integrante', 60], ['Parentesco', 44], ['Nacimiento', 35], ['Grupo sanguíneo', 35]],
        historial.familia.map(persona => [persona.nombre, persona.esPrincipal ? 'Titular' : persona.parentesco,
            persona.fechaNacimiento ? fecha(persona.fechaNacimiento) : '—', persona.grupoSanguineo]));

    tabla('Citas médicas', [['Fecha y hora', 27], ['Integrante', 31], ['Atención', 44], ['Lugar', 29], ['Notas', 43]],
        [...historial.citas].sort(porFecha).map(cita => [fecha(cita.fecha), cita.miembroNombre,
            [cita.especialidad, cita.medico].filter(Boolean).join('\n'), cita.lugar, cita.diagnostico]));

    tabla('Medicamentos', [['Integrante', 34], ['Medicamento', 36], ['Dosis', 31], ['Horarios', 30], ['Vigencia', 43]],
        historial.medicamentos.map(medicamento => [medicamento.miembroNombre, medicamento.nombre, medicamento.dosis,
            medicamento.horarios.join(', '), [fecha(medicamento.fechaInicio),
                medicamento.fechaFin ? fecha(medicamento.fechaFin) : 'Sin fecha de término'].join('\n')]));

    tabla('Exámenes médicos', [['Fecha', 23], ['Integrante', 31], ['Examen', 34], ['Lugar', 31], ['Resultados', 55]],
        [...historial.examenes].sort(porFecha).map(examen => [fecha(examen.fecha), examen.miembroNombre,
            examen.tipo, examen.lugar, examen.resultados || 'Pendiente']));

    tabla('Tomas registradas', [['Fecha', 25], ['Hora', 17], ['Integrante', 36], ['Medicamento', 47], ['Estado', 49]],
        [...(historial.tomas ?? [])].sort((a, b) => porFecha(a, b) || b.hora.localeCompare(a.hora))
            .map(toma => [fecha(toma.fecha), toma.hora, toma.miembroNombre, toma.titulo, estadosToma[toma.estado]]));

    const totalPaginas = doc.internal.getNumberOfPages();
    for (let pagina = 1; pagina <= totalPaginas; pagina++) {
        doc.setPage(pagina);
        separador(alto - 16);
        estilo(8.5, gris);
        const etiqueta = historial.usuarioActual.esDemo ? 'Demostración · Datos ficticios' : titulo;
        doc.text(etiqueta, margen, alto - 11);
        doc.text(`${pagina} de ${totalPaginas}`, ancho - margen, alto - 11, { align: 'right' });
    }

    return doc;
}
