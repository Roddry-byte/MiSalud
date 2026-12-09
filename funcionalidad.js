// ============================================
// APLICACIÓN DE HISTORIAL MÉDICO PERSONAL
// ============================================

const app = {
    ...vistaFamiliar,
    // Estado de la aplicación
    usuarioActual: null,
    citas: [],
    medicamentos: [],
    examenes: [],
    familia: [],

    // ============================================
    // INICIALIZACIÓN
    // ============================================
    init() {
        this.verificarSesion();
        this.configurarEventos();
        this.iniciarActualizacionAgenda();
    },

    // Verificar si hay sesión activa
    verificarSesion() {
        const usuario = JSON.parse(localStorage.getItem('usuarioActual'));
        if (usuario) {
            this.usuarioActual = usuario;
            this.cargarDatos();
            this.mostrarApp();
            this.actualizarVistas();
        } else {
            this.mostrarAuth();
        }
    },

    // Mostrar pantalla de autenticación
    mostrarAuth() {
        document.getElementById('authScreen').style.display = 'flex';
        document.getElementById('appScreen').style.display = 'none';
    },

    // Mostrar aplicación
    mostrarApp() {
        document.getElementById('authScreen').style.display = 'none';
        document.getElementById('appScreen').style.display = 'block';
        this.reiniciarVistaFamiliar();
        const avisoDemo = document.getElementById('dashboardDescription');
        avisoDemo.hidden = !this.usuarioActual.esDemo;
        avisoDemo.textContent = 'Datos ficticios. Los cambios se descartan al salir o recargar.';
        this.cambiarSeccion('dashboard');
    },

    iniciarDemo() {
        const hoy = new Date();
        const fechaCita = new Date(hoy);
        fechaCita.setDate(hoy.getDate() + 3);
        const fechaExamen = new Date(hoy);
        fechaExamen.setDate(hoy.getDate() - 5);
        const ayer = new Date(hoy);
        ayer.setDate(hoy.getDate() - 1);

        const titular = { id: 1, nombre: 'Camila Demo', parentesco: 'Usuario Principal', fechaNacimiento: '', grupoSanguineo: '', esPrincipal: true };
        const familiar = { id: 2, nombre: 'Martín Demo', parentesco: 'Hijo/a', fechaNacimiento: '', grupoSanguineo: '', esPrincipal: false };

        this.usuarioActual = { nombre: titular.nombre, esDemo: true };
        this.familia = [titular, familiar];
        this.citas = [{
            id: 1, miembroId: String(familiar.id), miembroNombre: familiar.nombre,
            especialidad: 'Control general', medico: 'Profesional de ejemplo',
            fecha: `${fechaLocal(fechaCita)}T10:00`, lugar: 'Centro de Salud Demo', diagnostico: ''
        }, {
            id: 2, miembroId: String(titular.id), miembroNombre: titular.nombre,
            especialidad: 'Control preventivo', medico: 'Profesional de ejemplo',
            fecha: `${fechaLocal(fechaCita)}T11:30`, lugar: 'Centro de Salud Demo', diagnostico: ''
        }];
        this.medicamentos = [{
            id: 1, miembroId: String(titular.id), miembroNombre: titular.nombre,
            nombre: 'Medicamento de ejemplo', dosis: 'Dosis de ejemplo',
            horarios: ['09:00', '21:00'], fechaInicio: fechaLocal(fechaExamen), fechaFin: null
        }];
        this.examenes = [{
            id: 1, miembroId: String(familiar.id), miembroNombre: familiar.nombre,
            tipo: 'Hemograma', fecha: fechaLocal(fechaExamen), lugar: 'Laboratorio Demo',
            resultados: 'Registro de ejemplo'
        }];
        const tomaDemo = { tipo: 'toma', medicamentoId: 1, miembroId: String(titular.id), miembroNombre: titular.nombre,
            titulo: 'Medicamento de ejemplo', detalle: 'Dosis de ejemplo', fecha: fechaLocal(ayer), hora: '09:00', estado: 'tomada' };
        this.tomas = { [this.claveToma(tomaDemo)]: tomaDemo };

        this.mostrarApp();
        this.actualizarVistas();
    },

    // ============================================
    // AUTENTICACIÓN
    // ============================================
    mostrarLogin() {
        document.getElementById('loginForm').style.display = 'block';
        document.getElementById('registerForm').style.display = 'none';
    },

    mostrarRegistro() {
        document.getElementById('loginForm').style.display = 'none';
        document.getElementById('registerForm').style.display = 'block';
    },

    registrarUsuario(nombre, email, password, rol) {
        const usuarios = JSON.parse(localStorage.getItem('usuarios')) || [];

        if (usuarios.find(u => u.email === email)) {
            this.mostrarNotificacion('El email ya está registrado', 'error');
            return false;
        }

        const nuevoUsuario = {
            id: Date.now(),
            nombre,
            email,
            password,
            rol,
            fechaRegistro: new Date().toISOString()
        };

        usuarios.push(nuevoUsuario);
        localStorage.setItem('usuarios', JSON.stringify(usuarios));

        this.mostrarNotificacion('Cuenta creada exitosamente');
        this.mostrarLogin();
        return true;
    },

    iniciarSesion(email, password) {
        const usuarios = JSON.parse(localStorage.getItem('usuarios')) || [];
        const usuario = usuarios.find(u => u.email === email && u.password === password);

        if (usuario) {
            this.usuarioActual = usuario;
            localStorage.setItem('usuarioActual', JSON.stringify(usuario));
            this.cargarDatos();
            this.mostrarApp();
            this.actualizarVistas();
            this.mostrarNotificacion('Bienvenido ' + usuario.nombre);
        } else {
            this.mostrarNotificacion('Email o contraseña incorrectos', 'error');
        }
    },

    cerrarSesion() {
        if (confirm('¿Estás seguro de cerrar sesión?')) {
            if (!this.usuarioActual.esDemo) localStorage.removeItem('usuarioActual');
            this.usuarioActual = null;
            this.citas = [];
            this.medicamentos = [];
            this.examenes = [];
            this.familia = [];
            this.tomas = {};
            this.mostrarAuth();
            this.mostrarNotificacion('Sesión cerrada');
        }
    },

    // ============================================
    // GESTIÓN DE DATOS
    // ============================================
    cargarDatos() {
        const userId = this.usuarioActual.id;
        this.citas = JSON.parse(localStorage.getItem(`citas_${userId}`)) || [];
        this.medicamentos = JSON.parse(localStorage.getItem(`medicamentos_${userId}`)) || [];
        this.examenes = JSON.parse(localStorage.getItem(`examenes_${userId}`)) || [];
        this.familia = JSON.parse(localStorage.getItem(`familia_${userId}`)) || [];
        this.tomas = JSON.parse(localStorage.getItem(`tomas_${userId}`)) ?? {};

        if (this.familia.length === 0) {
            this.familia.push({
                id: Date.now(),
                nombre: this.usuarioActual.nombre,
                parentesco: 'Usuario Principal',
                fechaNacimiento: '',
                grupoSanguineo: '',
                esPrincipal: true
            });
            this.guardarDatos();
        }
    },

    guardarDatos() {
        if (this.usuarioActual.esDemo) return;
        const userId = this.usuarioActual.id;
        localStorage.setItem(`citas_${userId}`, JSON.stringify(this.citas));
        localStorage.setItem(`medicamentos_${userId}`, JSON.stringify(this.medicamentos));
        localStorage.setItem(`examenes_${userId}`, JSON.stringify(this.examenes));
        localStorage.setItem(`familia_${userId}`, JSON.stringify(this.familia));
    },

    // ============================================
    // CONFIGURACIÓN DE EVENTOS
    // ============================================
    configurarEventos() {
        document.getElementById('btnDemo').addEventListener('click', () => this.iniciarDemo());
        this.configurarVistaFamiliar();

        // Navegación
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                this.cambiarSeccion(link.dataset.section);
            });
        });

        // Formulario de login
        document.getElementById('formLogin').addEventListener('submit', (e) => {
            e.preventDefault();
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            this.iniciarSesion(email, password);
        });

        // Formulario de registro
        document.getElementById('formRegister').addEventListener('submit', (e) => {
            e.preventDefault();
            const nombre = document.getElementById('registerNombre').value;
            const email = document.getElementById('registerEmail').value;
            const password = document.getElementById('registerPassword').value;
            const rol = document.getElementById('registerRol').value;

            if (password.length < 6) {
                this.mostrarNotificacion('La contraseña debe tener al menos 6 caracteres', 'error');
                return;
            }

            this.registrarUsuario(nombre, email, password, rol);
        });

        // Formulario de citas
        document.getElementById('formCita').addEventListener('submit', (e) => {
            e.preventDefault();
            this.guardarCita();
        });

        // Formulario de medicamentos
        document.getElementById('formMedicamento').addEventListener('submit', (e) => {
            e.preventDefault();
            this.guardarMedicamento();
        });

        // Formulario de exámenes
        document.getElementById('formExamen').addEventListener('submit', (e) => {
            e.preventDefault();
            this.guardarExamen();
        });

        // Formulario de miembros familiares
        document.getElementById('formMiembro').addEventListener('submit', (e) => {
            e.preventDefault();
            this.guardarMiembro();
        });

        // Cerrar modal al hacer clic fuera
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('cancel', e => {
                e.preventDefault();
                this.cerrarModal(modal.id);
            });
            modal.addEventListener('click', (e) => {
                const borde = modal.getBoundingClientRect();
                if (e.target === modal && (e.clientX < borde.left || e.clientX > borde.right
                    || e.clientY < borde.top || e.clientY > borde.bottom)) {
                    this.cerrarModal(modal.id);
                }
            });
        });
    },

    // ============================================
    // NAVEGACIÓN CORREGIDA
    // ============================================
    cambiarSeccion(seccionId) {
        const registros = ['citas', 'medicamentos', 'examenes'].includes(seccionId);
        document.getElementById('recordNav').hidden = !registros && seccionId !== 'historial';
        document.getElementById('selectorVista').hidden = !registros && !['historial', 'agenda'].includes(seccionId);
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        document.querySelectorAll('.nav-link').forEach(link => {
            const activo = link.dataset.section === seccionId;
            link.classList.toggle('active', activo);
            if (activo) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
        document.getElementById(seccionId).classList.add('active');
    },

    // ============================================
    // MODALES
    // ============================================
    mostrarModal(modalId) {
        this.actualizarSelectoresMiembros();
        if (modalId === 'modalMedicamento') document.getElementById('medicamentoError').hidden = true;
        document.getElementById(modalId).showModal();
    },

    cerrarModal(modalId) {
        document.getElementById(modalId).close();

        const formIds = {
            'modalCita': 'formCita',
            'modalMedicamento': 'formMedicamento',
            'modalExamen': 'formExamen',
            'modalMiembro': 'formMiembro'
        };

        if (formIds[modalId]) {
            document.getElementById(formIds[modalId]).reset();
            // Limpiar campos ocultos de ID
            const idFields = ['citaId', 'medId', 'examenId', 'miembroId'];
            idFields.forEach(field => {
                const input = document.getElementById(field);
                if (input) input.value = '';
            });
            // Restaurar títulos
            this.restaurarTitulosModales();
        }

        if (modalId === 'modalMiembro') {
            document.getElementById('miembroParentesco').disabled = false;
            document.querySelector('#formMiembro button[type="submit"]').textContent = 'Agregar';
        }
    },

    restaurarTitulosModales() {
        const titulos = {
            'tituloModalCita': 'Nueva cita médica',
            'tituloModalMedicamento': 'Nuevo medicamento',
            'tituloModalExamen': 'Nuevo examen médico',
            'tituloModalMiembro': 'Agregar integrante'
        };

        Object.entries(titulos).forEach(([id, texto]) => {
            const elemento = document.getElementById(id);
            if (elemento) elemento.textContent = texto;
        });
    },

    actualizarSelectoresMiembros() {
        const selectores = ['citaMiembro', 'medMiembro', 'examenMiembro'];

        selectores.forEach(selectorId => {
            const select = document.getElementById(selectorId);
            if (select) {
                select.innerHTML = '<option value="">Selecciona un integrante</option>';
                this.familia.forEach(miembro => {
                    const option = document.createElement('option');
                    option.value = miembro.id;
                    option.textContent = `${miembro.nombre} (${miembro.parentesco})`;
                    select.appendChild(option);
                });
                select.value = this.integranteActivo;
            }
        });
    },

    // ============================================
    // GESTIÓN DE CITAS (CON EDICIÓN)
    // ============================================
    guardarCita() {
        const id = document.getElementById('citaId').value;
        const citaData = {
            miembroId: document.getElementById('citaMiembro').value,
            miembroNombre: this.obtenerNombreMiembro(document.getElementById('citaMiembro').value),
            especialidad: document.getElementById('citaEspecialidad').value,
            medico: document.getElementById('citaMedico').value,
            fecha: document.getElementById('citaFecha').value,
            lugar: document.getElementById('citaLugar').value,
            diagnostico: document.getElementById('citaDiagnostico').value || ''
        };

        if (id) {
            // Editar cita existente
            const index = this.citas.findIndex(c => c.id == id);
            if (index !== -1) {
                this.citas[index] = { ...this.citas[index], ...citaData };
                this.mostrarNotificacion('Cita actualizada correctamente');
            }
        } else {
            // Nueva cita
            this.citas.push({ id: Date.now(), ...citaData });
            this.mostrarNotificacion('Cita agregada correctamente');
        }

        this.guardarDatos();
        this.actualizarVistas();
        this.cerrarModal('modalCita');
    },

    editarCita(id) {
        const cita = this.citas.find(c => c.id === id);
        if (!cita) return;

        this.mostrarModal('modalCita');
        document.getElementById('citaId').value = cita.id;
        document.getElementById('citaMiembro').value = cita.miembroId;
        document.getElementById('citaEspecialidad').value = cita.especialidad;
        document.getElementById('citaMedico').value = cita.medico;
        document.getElementById('citaFecha').value = cita.fecha;
        document.getElementById('citaLugar').value = cita.lugar;
        document.getElementById('citaDiagnostico').value = cita.diagnostico || '';

        document.getElementById('tituloModalCita').textContent = 'Editar cita médica';
    },

    eliminarCita(id) {
        if (confirm('¿Estás seguro de eliminar esta cita?')) {
            this.citas = this.citas.filter(c => c.id !== id);
            this.guardarDatos();
            this.actualizarVistas();
            this.mostrarNotificacion('Cita eliminada');
        }
    },

    renderizarCitas() {
        const container = document.getElementById('listaCitas');
        const registros = this.citas.filter(registro => this.coincideIntegrante(registro));

        if (registros.length === 0) {
            container.innerHTML = `
              <div class="empty-state">
                <p>No hay citas registradas</p>
              </div>`;
            return;
        }

        const citasOrdenadas = registros.sort((a, b) =>
            new Date(b.fecha) - new Date(a.fecha)
        );

        container.innerHTML = citasOrdenadas.map(cita => `
      <div class="list-item">
        <div class="list-item-content">
          <h3>${this.escaparTexto(cita.especialidad)}</h3>
          <p><strong>Paciente:</strong> ${this.escaparTexto(this.nombreDelRegistro(cita))}</p>
          <p><strong>Médico:</strong> ${this.escaparTexto(cita.medico)}</p>
          <p><strong>Fecha:</strong> ${this.formatearFecha(cita.fecha)}</p>
          <p><strong>Lugar:</strong> ${this.escaparTexto(cita.lugar)}</p>
          ${cita.diagnostico ? `<p class="record-notes"><strong>Diagnóstico:</strong> ${this.escaparTexto(cita.diagnostico)}</p>` : ''}
        </div>
        <div class="list-item-actions">
          <button class="btn btn--outline btn--sm" onclick="app.editarCita(${cita.id})">Editar</button>
          <button class="btn btn--danger btn--sm" onclick="app.eliminarCita(${cita.id})">Eliminar</button>
        </div>
      </div>
    `).join('');
    },

    // ============================================
    // GESTIÓN DE MEDICAMENTOS (CON EDICIÓN)
    // ============================================
    guardarMedicamento() {
        const id = document.getElementById('medId').value;
        const horarios = normalizarHoras(document.getElementById('medHorarios').value.split(','));

        const medData = {
            miembroId: document.getElementById('medMiembro').value,
            miembroNombre: this.obtenerNombreMiembro(document.getElementById('medMiembro').value),
            nombre: document.getElementById('medNombre').value,
            dosis: document.getElementById('medDosis').value,
            horarios: [...new Set(horarios)].sort(),
            fechaInicio: document.getElementById('medFechaInicio').value,
            fechaFin: document.getElementById('medFechaFin').value || null
        };
        if (horarios.includes('') || (medData.fechaFin && medData.fechaFin < medData.fechaInicio)) {
            const aviso = document.getElementById('medicamentoError');
            aviso.hidden = false;
            aviso.textContent = horarios.includes('') ? 'Escribe los horarios en formato HH:MM, separados por comas.'
                : 'La fecha de término debe ser posterior o igual a la fecha de inicio.';
            return;
        }

        if (id) {
            // Editar medicamento existente
            const index = this.medicamentos.findIndex(m => m.id == id);
            if (index !== -1) {
                this.medicamentos[index] = { ...this.medicamentos[index], ...medData };
                this.mostrarNotificacion('Medicamento actualizado correctamente');
            }
        } else {
            // Nuevo medicamento
            this.medicamentos.push({ id: Date.now(), ...medData });
            this.mostrarNotificacion('Medicamento agregado correctamente');
        }

        this.guardarDatos();
        this.actualizarVistas();
        this.cerrarModal('modalMedicamento');
    },

    editarMedicamento(id) {
        const med = this.medicamentos.find(m => m.id === id);
        if (!med) return;

        this.mostrarModal('modalMedicamento');
        document.getElementById('medId').value = med.id;
        document.getElementById('medMiembro').value = med.miembroId;
        document.getElementById('medNombre').value = med.nombre;
        document.getElementById('medDosis').value = med.dosis;
        document.getElementById('medHorarios').value = med.horarios.join(', ');
        document.getElementById('medFechaInicio').value = med.fechaInicio;
        document.getElementById('medFechaFin').value = med.fechaFin || '';

        document.getElementById('tituloModalMedicamento').textContent = 'Editar medicamento';
    },

    eliminarMedicamento(id) {
        if (confirm('¿Estás seguro de eliminar este medicamento?')) {
            this.medicamentos = this.medicamentos.filter(m => m.id !== id);
            this.guardarDatos();
            this.actualizarVistas();
            this.mostrarNotificacion('Medicamento eliminado');
        }
    },

    renderizarMedicamentos() {
        const container = document.getElementById('listaMedicamentos');
        const registros = this.medicamentos.filter(registro => this.coincideIntegrante(registro));

        if (registros.length === 0) {
            container.innerHTML = `
              <div class="empty-state">
                <p>No hay medicamentos registrados</p>
              </div>`;
            return;
        }

        container.innerHTML = registros.map(med => `
      <div class="list-item">
        <div class="list-item-content">
          <h3>${this.escaparTexto(med.nombre)}</h3>
          <p><strong>Paciente:</strong> ${this.escaparTexto(this.nombreDelRegistro(med))}</p>
          <p><strong>Dosis:</strong> ${this.escaparTexto(med.dosis)}</p>
          <p><strong>Horarios:</strong> ${this.escaparTexto(med.horarios.join(', '))}</p>
          <p><strong>Inicio:</strong> ${this.formatearFechaSolo(med.fechaInicio)}</p>
          ${med.fechaFin ? `<p><strong>Fin:</strong> ${this.formatearFechaSolo(med.fechaFin)}</p>` : ''}
        </div>
        <div class="list-item-actions">
          <button class="btn btn--outline btn--sm" onclick="app.editarMedicamento(${med.id})">Editar</button>
          <button class="btn btn--danger btn--sm" onclick="app.eliminarMedicamento(${med.id})">Eliminar</button>
        </div>
      </div>
    `).join('');
    },

    // ============================================
    // GESTIÓN DE EXÁMENES (CON EDICIÓN)
    // ============================================
    guardarExamen() {
        const id = document.getElementById('examenId').value;
        const examenData = {
            miembroId: document.getElementById('examenMiembro').value,
            miembroNombre: this.obtenerNombreMiembro(document.getElementById('examenMiembro').value),
            tipo: document.getElementById('examenTipo').value,
            fecha: document.getElementById('examenFecha').value,
            lugar: document.getElementById('examenLugar').value,
            resultados: document.getElementById('examenResultados').value || ''
        };

        if (id) {
            // Editar examen existente
            const index = this.examenes.findIndex(e => e.id == id);
            if (index !== -1) {
                this.examenes[index] = { ...this.examenes[index], ...examenData };
                this.mostrarNotificacion('Examen actualizado correctamente');
            }
        } else {
            // Nuevo examen
            this.examenes.push({ id: Date.now(), ...examenData });
            this.mostrarNotificacion('Examen agregado correctamente');
        }

        this.guardarDatos();
        this.actualizarVistas();
        this.cerrarModal('modalExamen');
    },

    editarExamen(id) {
        const examen = this.examenes.find(e => e.id === id);
        if (!examen) return;

        this.mostrarModal('modalExamen');
        document.getElementById('examenId').value = examen.id;
        document.getElementById('examenMiembro').value = examen.miembroId;
        document.getElementById('examenTipo').value = examen.tipo;
        document.getElementById('examenFecha').value = examen.fecha;
        document.getElementById('examenLugar').value = examen.lugar;
        document.getElementById('examenResultados').value = examen.resultados || '';

        document.getElementById('tituloModalExamen').textContent = 'Editar examen médico';
    },

    eliminarExamen(id) {
        if (confirm('¿Estás seguro de eliminar este examen?')) {
            this.examenes = this.examenes.filter(e => e.id !== id);
            this.guardarDatos();
            this.actualizarVistas();
            this.mostrarNotificacion('Examen eliminado');
        }
    },

    renderizarExamenes() {
        const container = document.getElementById('listaExamenes');
        const registros = this.examenes.filter(registro => this.coincideIntegrante(registro));

        if (registros.length === 0) {
            container.innerHTML = `
              <div class="empty-state">
                <p>No hay exámenes registrados</p>
              </div>`;
            return;
        }

        const examenesOrdenados = registros.sort((a, b) =>
            new Date(b.fecha) - new Date(a.fecha)
        );

        container.innerHTML = examenesOrdenados.map(examen => `
      <div class="list-item">
        <div class="list-item-content">
          <h3>${this.escaparTexto(examen.tipo)}</h3>
          <p><strong>Paciente:</strong> ${this.escaparTexto(this.nombreDelRegistro(examen))}</p>
          <p><strong>Fecha:</strong> ${this.formatearFechaSolo(examen.fecha)}</p>
          <p><strong>Lugar:</strong> ${this.escaparTexto(examen.lugar)}</p>
          ${examen.resultados ? `<p class="record-notes"><strong>Resultados:</strong> ${this.escaparTexto(examen.resultados)}</p>` : ''}
        </div>
        <div class="list-item-actions">
          <button class="btn btn--outline btn--sm" onclick="app.editarExamen(${examen.id})">Editar</button>
          <button class="btn btn--danger btn--sm" onclick="app.eliminarExamen(${examen.id})">Eliminar</button>
        </div>
      </div>
    `).join('');
    },

    // ============================================
    // GESTIÓN DE FAMILIA (CON EDICIÓN COMPLETA)
    // ============================================
    guardarMiembro() {
        const id = document.getElementById('miembroId').value;
        const miembroData = {
            nombre: document.getElementById('miembroNombre').value,
            parentesco: document.getElementById('miembroParentesco').value,
            fechaNacimiento: document.getElementById('miembroFechaNac').value,
            grupoSanguineo: document.getElementById('miembroGrupoSanguineo').value || '',
            esPrincipal: false
        };

        if (id) {
            // Editar miembro existente
            const index = this.familia.findIndex(m => m.id == id);
            if (index !== -1) {
                // Mantener propiedades importantes
                this.familia[index] = {
                    ...this.familia[index],
                    ...miembroData,
                    esPrincipal: this.familia[index].esPrincipal // Mantener estado principal
                };

                // Si es el usuario principal, actualizar también el nombre en la sesión
                if (this.familia[index].esPrincipal) {
                    this.usuarioActual.nombre = miembroData.nombre;

                    if (!this.usuarioActual.esDemo) {
                        localStorage.setItem('usuarioActual', JSON.stringify(this.usuarioActual));
                        const usuarios = JSON.parse(localStorage.getItem('usuarios')) || [];
                        const indexUsuario = usuarios.findIndex(u => u.id === this.usuarioActual.id);
                        if (indexUsuario !== -1) {
                            usuarios[indexUsuario].nombre = miembroData.nombre;
                            localStorage.setItem('usuarios', JSON.stringify(usuarios));
                        }
                    }
                }

                this.mostrarNotificacion('Datos actualizados correctamente');
            }
        } else {
            // Nuevo miembro
            this.familia.push({ id: Date.now(), ...miembroData });
            this.mostrarNotificacion('Miembro agregado correctamente');
        }

        this.guardarDatos();
        this.actualizarVistas();
        this.cerrarModal('modalMiembro');
    },

    editarMiembro(id) {
        const miembro = this.familia.find(m => m.id === id);
        if (!miembro) return;

        document.getElementById('miembroId').value = miembro.id;
        document.getElementById('miembroNombre').value = miembro.nombre;
        const parentesco = document.getElementById('miembroParentesco');
        parentesco.value = miembro.parentesco;
        parentesco.disabled = miembro.esPrincipal;
        document.getElementById('miembroFechaNac').value = miembro.fechaNacimiento;
        document.getElementById('miembroGrupoSanguineo').value = miembro.grupoSanguineo || '';

        const titulo = miembro.esPrincipal ? 'Editar mis datos' : 'Editar integrante';
        document.getElementById('tituloModalMiembro').textContent = titulo;

        // Cambiar texto del botón si está editando
        const submitBtn = document.querySelector('#formMiembro button[type="submit"]');
        if (submitBtn) submitBtn.textContent = 'Guardar cambios';

        this.mostrarModal('modalMiembro');
    },

    eliminarMiembro(id) {
        const miembro = this.familia.find(m => m.id === id);

        if (miembro && miembro.esPrincipal) {
            this.mostrarNotificacion('No puedes eliminar el usuario principal', 'error');
            return;
        }

        if (confirm('¿Estás seguro de eliminar este miembro?')) {
            this.familia = this.familia.filter(m => m.id !== id);
            this.guardarDatos();
            this.actualizarVistas();
            this.mostrarNotificacion('Miembro eliminado');
        }
    },

    renderizarFamilia() {
        const container = document.getElementById('listaFamilia');
        if (!container) return;

        if (this.familia.length === 0) {
            container.innerHTML = `
              <div class="empty-state">
                <p>No hay miembros registrados</p>
              </div>`;
            return;
        }

        container.innerHTML = this.familia.map(miembro => {
            const edad = miembro.fechaNacimiento ? this.calcularEdad(miembro.fechaNacimiento) : '';

            return `
        <div class="list-item">
          <div class="list-item-content">
            <h3>${this.escaparTexto(miembro.nombre)}</h3>
            <p><strong>Parentesco:</strong> ${miembro.esPrincipal ? 'Titular' : this.escaparTexto(miembro.parentesco)}</p>
            ${edad ? `<p><strong>Edad:</strong> ${edad} años</p>` : ''}
            ${miembro.grupoSanguineo ? `<p><strong>Grupo sanguíneo:</strong> ${this.escaparTexto(miembro.grupoSanguineo)}</p>` : ''}
          </div>
          <div class="list-item-actions">
            <button class="btn btn--outline btn--sm" onclick="app.editarMiembro(${miembro.id})">Editar</button>
            ${!miembro.esPrincipal ? `<button class="btn btn--danger btn--sm" onclick="app.eliminarMiembro(${miembro.id})">Eliminar</button>` : ''}
          </div>
        </div>
      `;
        }).join('');
    },

    calcularEdad(fechaNacimiento) {
        const hoy = new Date();
        const nacimiento = new Date(fechaNacimiento);
        let edad = hoy.getFullYear() - nacimiento.getFullYear();
        const mes = hoy.getMonth() - nacimiento.getMonth();
        if (mes < 0 || (mes === 0 && hoy.getDate() < nacimiento.getDate())) {
            edad--;
        }
        return edad;
    },

    obtenerNombreMiembro(miembroId) {
        const miembro = this.familia.find(m => m.id == miembroId);
        return miembro ? miembro.nombre : 'Desconocido';
    },

    actualizarVistas() {
        this.renderizarPerfiles();
        this.renderizarAgenda();
        this.renderizarProximasCitas();
        this.renderizarHistorial();
        this.renderizarCitas();
        this.renderizarMedicamentos();
        this.renderizarExamenes();
        this.renderizarFamilia();
    },

    // ============================================
    // UTILIDADES
    // ============================================
    mostrarNotificacion(mensaje, tipo = 'success') {
        const notif = document.getElementById('notificacion');
        if (!notif) return;

        clearTimeout(this.temporizadorNotificacion);
        notif.dataset.tipo = tipo;
        notif.hidden = false;
        notif.textContent = mensaje;
        this.temporizadorNotificacion = setTimeout(() => {
            notif.hidden = true;
        }, 4000);
    },

    escaparTexto(valor) {
        return String(valor ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    },

    formatearFecha(fechaStr) {
        if (!fechaStr) return 'Fecha no válida';
        try {
            const fecha = new Date(fechaStr);
            if (isNaN(fecha.getTime())) return 'Fecha no válida';

            const opciones = {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            };
            return fecha.toLocaleDateString('es-ES', opciones);
        } catch (error) {
            return 'Fecha no válida';
        }
    },

    formatearFechaSolo(fechaStr) {
        if (!fechaStr) return 'Fecha no válida';
        try {
            const fecha = new Date(fechaStr + 'T00:00:00');
            if (isNaN(fecha.getTime())) return 'Fecha no válida';

            const opciones = {
                day: '2-digit',
                month: 'long',
                year: 'numeric'
            };
            return fecha.toLocaleDateString('es-ES', opciones);
        } catch (error) {
            return 'Fecha no válida';
        }
    }
};

// ============================================
// INICIALIZAR APLICACIÓN
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
