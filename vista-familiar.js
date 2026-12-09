function fechaLocal(fecha = new Date()) {
    return new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function normalizarHoras(horarios) {
    return horarios.map(hora => {
        const partes = /^(\d{1,2}):([0-5]\d)$/.exec(hora.trim());
        return partes && Number(partes[1]) < 24 ? `${partes[1].padStart(2, '0')}:${partes[2]}` : '';
    });
}

function cruzaPeriodo(inicio, fin, desde, hasta) {
    if (!inicio) return !desde && !hasta;
    const diaInicial = inicio.slice(0, 10);
    const diaFinal = fin?.slice(0, 10);
    return (!hasta || diaInicial <= hasta) && (!desde || !diaFinal || diaFinal >= desde);
}

const estadosToma = { tomada: 'Tomada', omitida: 'Omitida' };

const vistaFamiliar = {
    integranteActivo: '',
    tomas: {},

    configurarVistaFamiliar() {
        document.getElementById('perfilesFamilia').addEventListener('click', evento => {
            const boton = evento.target.closest('button[data-integrante]');
            if (!boton) return;
            this.seleccionarIntegrante(decodeURIComponent(boton.dataset.integrante));
            document.querySelector('#perfilesFamilia button[aria-pressed="true"]')?.focus();
        });
        document.getElementById('integranteActual').addEventListener('change', evento => this.seleccionarIntegrante(evento.target.value));
        document.getElementById('agendaFecha').addEventListener('change', () => this.renderizarAgenda());
        for (const id of ['historialBusqueda', 'historialTipo', 'historialDesde', 'historialHasta']) {
            document.getElementById(id).addEventListener('input', () => this.renderizarHistorial());
        }
        for (const id of ['agendaHoy', 'agendaLista']) {
            const contenedor = document.getElementById(id);
            contenedor.addEventListener('change', evento => {
                const control = evento.target;
                const fecha = id === 'agendaHoy' ? fechaLocal() : document.getElementById('agendaFecha').value;
                if (!control.dataset.toma) return;
                const clave = control.dataset.toma;
                this.registrarToma(clave, fecha, control.value);
                [...contenedor.querySelectorAll('select[data-toma]')].find(select => select.dataset.toma === clave)?.focus();
            });
        }
        document.getElementById('formExportar').addEventListener('submit', evento => {
            evento.preventDefault();
            this.descargarHistorial();
        });
    },

    reiniciarVistaFamiliar() {
        this.integranteActivo = String(this.familia.find(persona => persona.esPrincipal)?.id ?? '');
        this.diaVisible = fechaLocal();
        document.getElementById('agendaFecha').value = this.diaVisible;
        for (const id of ['historialBusqueda', 'historialTipo', 'historialDesde', 'historialHasta']) {
            document.getElementById(id).value = '';
        }
        document.getElementById('formExportar').reset();
    },

    seleccionarIntegrante(id) {
        this.integranteActivo = id;
        this.actualizarVistas();
    },

    coincideIntegrante(registro, id = this.integranteActivo) {
        return !id || String(registro.miembroId) === id;
    },

    nombreDelRegistro(registro) {
        return this.familia.find(persona => String(persona.id) === String(registro.miembroId))?.nombre
            ?? registro.miembroNombre;
    },

    llenarFiltroIntegrantes(select, valor) {
        select.replaceChildren();
        for (const [id, nombre] of [['', 'Toda la familia'], ...this.familia.map(persona => [String(persona.id), persona.nombre])]) {
            const opcion = document.createElement('option');
            opcion.value = id;
            opcion.textContent = nombre;
            select.append(opcion);
        }
        select.value = valor;
    },

    renderizarPerfiles() {
        if (!this.familia.some(persona => String(persona.id) === this.integranteActivo)) this.integranteActivo = '';
        const perfiles = this.familia.map(persona => [`${persona.id}`, persona.nombre,
            persona.esPrincipal ? 'Titular' : persona.parentesco]);
        perfiles.push(['', 'Toda la familia', 'Resumen de todos los integrantes']);
        document.getElementById('perfilesFamilia').innerHTML = perfiles.map(([id, nombre, parentesco]) => `
            <button type="button" class="profile-button" data-integrante="${encodeURIComponent(id)}" aria-pressed="${id === this.integranteActivo}">
                <strong>${this.escaparTexto(nombre)}</strong><span>${this.escaparTexto(parentesco)}</span>
            </button>`).join('');
        this.llenarFiltroIntegrantes(document.getElementById('integranteActual'), this.integranteActivo);
    },

    claveToma({ medicamentoId, miembroId, fecha, hora }) {
        return encodeURIComponent(JSON.stringify([String(medicamentoId), String(miembroId), fecha, hora]));
    },

    obtenerAgenda(fecha) {
        const citas = this.citas.filter(cita => this.coincideIntegrante(cita) && cita.fecha?.slice(0, 10) === fecha)
            .map(cita => ({ ...cita, tipo: 'cita', hora: cita.fecha.slice(11, 16), titulo: cita.especialidad, detalle: cita.lugar }));
        const dosis = new Map();
        for (const med of this.medicamentos) {
            if (!this.coincideIntegrante(med) || !cruzaPeriodo(med.fechaInicio, med.fechaFin, fecha, fecha)) continue;
            for (const hora of new Set(normalizarHoras(med.horarios).filter(Boolean))) {
                const toma = {
                    medicamentoId: med.id, miembroId: med.miembroId, miembroNombre: med.miembroNombre,
                    titulo: med.nombre, detalle: med.dosis, fecha, hora, tipo: 'toma'
                };
                dosis.set(this.claveToma(toma), toma);
            }
        }
        for (const [clave, toma] of Object.entries(this.tomas)) {
            if (toma.fecha === fecha && this.coincideIntegrante(toma)) dosis.set(clave, toma);
        }
        return [...citas, ...dosis.values()].sort((a, b) => a.hora.localeCompare(b.hora));
    },

    registrarToma(clave, fecha, estado) {
        const evento = this.obtenerAgenda(fecha).find(item => item.tipo === 'toma' && this.claveToma(item) === clave);
        if (!evento || fecha > fechaLocal() || (estado !== '' && !Object.hasOwn(estadosToma, estado))) {
            this.renderizarAgenda();
            return;
        }
        try {
            const llave = `tomas_${this.usuarioActual.id}`;
            const tomas = this.usuarioActual.esDemo ? { ...this.tomas } : JSON.parse(localStorage.getItem(llave)) ?? {};
            if (estado) tomas[clave] = { ...evento, estado, registradoEn: new Date().toISOString() };
            else delete tomas[clave];
            if (!this.usuarioActual.esDemo) localStorage.setItem(llave, JSON.stringify(tomas));
            this.tomas = tomas;
            this.mostrarNotificacion(estado ? `Toma registrada como ${estadosToma[estado].toLowerCase()}.` : 'Toma marcada como pendiente.');
        } catch {
            this.mostrarNotificacion('No se pudo guardar la toma en este navegador.', 'error');
        }
        this.renderizarAgenda();
        this.renderizarHistorial();
    },

    renderizarAgenda() {
        const hoy = fechaLocal();
        const fechaElegida = document.getElementById('agendaFecha').value;
        const nombre = this.familia.find(persona => String(persona.id) === this.integranteActivo)?.nombre;
        document.getElementById('tituloAgendaHoy').textContent = nombre ? `Hoy · ${nombre}` : 'Agenda de hoy';

        for (const [id, fecha] of [['agendaHoy', hoy], ['agendaLista', fechaElegida]]) {
            const eventos = fecha ? this.obtenerAgenda(fecha) : [];
            document.getElementById(id).innerHTML = eventos.length ? eventos.map(evento => {
                const titulo = this.escaparTexto(evento.titulo);
                const persona = this.escaparTexto(this.nombreDelRegistro(evento));
                const detalle = this.escaparTexto(evento.detalle);
                const control = evento.tipo === 'toma' && fecha <= hoy ? `
                    <select class="form-control dose-state" data-toma="${this.claveToma(evento)}">
                        <option value=""${evento.estado ? '' : ' selected'}>Pendiente</option>
                        <option value="tomada"${evento.estado === 'tomada' ? ' selected' : ''}>Tomada</option>
                        <option value="omitida"${evento.estado === 'omitida' ? ' selected' : ''}>Omitida</option>
                    </select>` : '';
                return `<div class="agenda-row">
                    <span class="agenda-time">${this.escaparTexto(evento.hora) || '—'}</span>
                    <div class="agenda-entry"><strong>${titulo}</strong><p>${persona} · ${evento.tipo === 'cita' ? 'Cita' : 'Toma'}${detalle ? ` · ${detalle}` : ''}</p></div>
                    ${control ? `<label class="dose-control"><span class="sr-only">Estado de ${titulo} para ${persona} a las ${this.escaparTexto(evento.hora)}</span>${control}</label>` : ''}
                </div>`;
            }).join('') : `<p class="empty-state">${fecha ? 'Sin citas ni tomas para este día.' : 'Selecciona una fecha.'}</p>`;
        }
    },

    irAHoy() {
        document.getElementById('agendaFecha').value = fechaLocal();
        this.cambiarSeccion('agenda');
        this.renderizarAgenda();
    },

    moverAgenda(dias) {
        const campo = document.getElementById('agendaFecha');
        const fecha = new Date(`${campo.value || fechaLocal()}T12:00:00`);
        fecha.setDate(fecha.getDate() + dias);
        campo.value = fechaLocal(fecha);
        this.renderizarAgenda();
    },

    iniciarActualizacionAgenda() {
        setInterval(() => {
            const hoy = fechaLocal();
            if (!this.usuarioActual || hoy === this.diaVisible) return;
            const campo = document.getElementById('agendaFecha');
            if (campo.value === this.diaVisible) campo.value = hoy;
            this.diaVisible = hoy;
            this.renderizarAgenda();
            this.renderizarProximasCitas();
        }, 60_000);
    },

    renderizarProximasCitas() {
        const ahora = new Date();
        const citas = this.citas.filter(cita => this.coincideIntegrante(cita) && new Date(cita.fecha) > ahora)
            .sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 4);
        document.getElementById('proximasCitas').innerHTML = citas.length ? citas.map(cita => `
            <div class="agenda-row upcoming-row">
                <span class="agenda-time">${this.formatearFecha(cita.fecha)}</span>
                <div class="agenda-entry"><strong>${this.escaparTexto(cita.especialidad)}</strong>
                <p>${this.escaparTexto(this.nombreDelRegistro(cita))} · ${this.escaparTexto(cita.lugar)}</p></div>
            </div>`).join('') : '<p class="empty-state">No hay próximas citas para esta selección.</p>';
    },

    obtenerHistorial({ tipo = '', desde = '', hasta = '', busqueda = '' } = {}) {
        const registros = [
            ...this.citas.map(cita => ({ ...cita, tipo: 'cita', titulo: cita.especialidad, etiqueta: 'Cita', detalle: [cita.medico, cita.lugar, cita.diagnostico] })),
            ...this.medicamentos.map(med => ({ ...med, fecha: med.fechaInicio, tipo: 'medicamento', titulo: med.nombre,
                etiqueta: 'Medicamento · inicio', detalle: [med.dosis, med.horarios.join(', ')] })),
            ...this.examenes.map(examen => ({ ...examen, tipo: 'examen', titulo: examen.tipo, etiqueta: 'Examen', detalle: [examen.lugar, examen.resultados] })),
            ...Object.values(this.tomas).map(toma => ({ ...toma, fecha: `${toma.fecha}T${toma.hora}`, etiqueta: 'Toma registrada',
                detalle: [estadosToma[toma.estado], toma.detalle] }))
        ];
        const normalizar = texto => texto.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
        const terminos = normalizar(busqueda.trim()).split(/\s+/).filter(Boolean);
        return registros.filter(registro => {
            if (!this.coincideIntegrante(registro) || (tipo && registro.tipo !== tipo)
                || !cruzaPeriodo(registro.fecha, registro.fecha, desde, hasta)) return false;
            const contenido = normalizar([registro.titulo, registro.etiqueta, this.nombreDelRegistro(registro), ...registro.detalle].join(' '));
            return terminos.every(termino => contenido.includes(termino));
        }).sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''));
    },

    renderizarHistorial() {
        const desde = document.getElementById('historialDesde').value;
        const hasta = document.getElementById('historialHasta').value;
        const invalido = desde && hasta && desde > hasta;
        const registros = invalido ? [] : this.obtenerHistorial({ desde, hasta,
            tipo: document.getElementById('historialTipo').value, busqueda: document.getElementById('historialBusqueda').value });
        document.getElementById('historialCantidad').textContent = invalido ? 'La fecha de inicio es posterior a la fecha de término.'
            : `${registros.length} ${registros.length === 1 ? 'registro' : 'registros'}`;
        document.getElementById('historialLista').innerHTML = registros.length ? registros.map(registro => `
            <div class="agenda-row history-row">
                <span class="agenda-time">${registro.fecha ? this.formatearFechaSolo(registro.fecha.slice(0, 10)) : 'Sin fecha'}
                    ${registro.fecha?.includes('T') ? `<span>${this.escaparTexto(registro.fecha.slice(11, 16))}</span>` : ''}
                </span>
                <div class="agenda-entry">
                    <strong>${this.escaparTexto(registro.titulo)}</strong>
                    <p>${this.escaparTexto(registro.etiqueta)} · ${this.escaparTexto(this.nombreDelRegistro(registro))}</p>
                    ${registro.detalle.filter(Boolean).map(item => `<p>${this.escaparTexto(item)}</p>`).join('')}
                </div>
            </div>`).join('') : '<p class="empty-state">No hay registros para estos filtros.</p>';
    },

    abrirExportacion() {
        document.getElementById('formExportar').reset();
        document.getElementById('exportarError').hidden = true;
        this.llenarFiltroIntegrantes(document.getElementById('exportarIntegrante'), this.integranteActivo);
        document.getElementById('exportarDesde').value = document.getElementById('historialDesde').value;
        document.getElementById('exportarHasta').value = document.getElementById('historialHasta').value;
        this.mostrarModal('modalExportar');
    },

    datosParaExportar(id, desde, hasta) {
        const incluir = registro => this.coincideIntegrante(registro, id);
        const enPeriodo = registro => incluir(registro) && cruzaPeriodo(registro.fecha, registro.fecha, desde, hasta);
        const conNombre = registro => ({ ...registro, miembroNombre: this.nombreDelRegistro(registro) });
        return {
            usuarioActual: this.usuarioActual,
            alcance: { nombre: this.familia.find(persona => String(persona.id) === id)?.nombre, desde, hasta },
            familia: this.familia.filter(persona => !id || String(persona.id) === id),
            citas: this.citas.filter(enPeriodo).map(conNombre),
            examenes: this.examenes.filter(enPeriodo).map(conNombre),
            medicamentos: this.medicamentos.filter(med => incluir(med)
                && cruzaPeriodo(med.fechaInicio, med.fechaFin, desde, hasta)).map(conNombre),
            tomas: Object.values(this.tomas).filter(enPeriodo).map(conNombre)
        };
    },

    descargarHistorial() {
        const desde = document.getElementById('exportarDesde').value;
        const hasta = document.getElementById('exportarHasta').value;
        const aviso = document.getElementById('exportarError');
        aviso.hidden = false;
        if (desde && hasta && desde > hasta) {
            aviso.textContent = 'La fecha de inicio debe ser anterior o igual a la fecha de término.';
            return;
        }
        if (!window.jspdf) {
            aviso.textContent = 'No se cargó el generador de PDF. Recarga la página con conexión a internet.';
            return;
        }
        try {
            const id = document.getElementById('exportarIntegrante').value;
            const doc = crearHistorialPdf(window.jspdf.jsPDF, this.datosParaExportar(id, desde, hasta));
            doc.save(this.usuarioActual.esDemo ? 'MiSalud_Historial_demo.pdf' : 'MiSalud_Historial.pdf');
            this.cerrarModal('modalExportar');
            this.mostrarNotificacion('PDF generado correctamente.');
        } catch (error) {
            console.error('Error al generar el PDF:', error);
            aviso.textContent = 'No se pudo generar el PDF. Inténtalo nuevamente.';
        }
    }
};
