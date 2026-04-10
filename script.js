/**
 * Cronograma Activities BI - Logic
 * Organization and data management
 */

const SHEET_ID = '1A4A7LyssygGIT9M2nbnLg7BdPt9KwLEjmZPf5x8qm6M';
const SHEET_TITLE = 'cronograma';
let DATOS_GLOBALES = [];
let ordenActual = { col: 5, asc: true };
let detalleActual = { tipo: null, valor: null };

// Initialize Google Charts
google.charts.load('current', {
    'packages': ['gantt', 'corechart', 'bar'],
    'language': 'es'
});

/**
 * Changes the active view (Activities, Gantt, Stats)
 */
function cambiarVista(vista) {
    document.querySelectorAll('main > section').forEach(s => s.classList.add('hidden'));
    document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
    document.getElementById(`vista-${vista}`).classList.remove('hidden');
    document.getElementById(`tab-${vista}`).classList.add('active');
    
    if (vista === 'gantt') setTimeout(dibujarGantt, 50);
    if (vista === 'stats') dibujarEstadisticas();
}

/**
 * Fetches data from Google Sheets
 */
function intentarCargar() {
    const cacheBuster = new Date().getTime();
    const script = document.createElement('script');
    script.src = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=responseHandler:renderizar&sheet=${encodeURIComponent(SHEET_TITLE)}&cb=${cacheBuster}`;
    document.body.appendChild(script);
}

/**
 * Callback function for Google Sheets response
 */
window.renderizar = function(data) {
    DATOS_GLOBALES = data.table.rows;
    document.getElementById('last-update').innerText = "Última Actualización: " + new Date().toLocaleTimeString();
    
    // Default sort by column 5 (Date)
    DATOS_GLOBALES.sort((a, b) => (cleanDate(a.c[5]?.v) - cleanDate(b.c[5]?.v)));
    
    renderizarTabla();
    
    // Auto-update visible charts
    const vistaGantt = !document.getElementById('vista-gantt').classList.contains('hidden');
    const vistaStats = !document.getElementById('vista-stats').classList.contains('hidden');
    
    if (vistaGantt) dibujarGantt();
    if (vistaStats) dibujarEstadisticas();
    
    if (!document.getElementById('detalle-stats').classList.contains('hidden')) {
        mostrarDetalle(detalleActual.tipo, detalleActual.valor);
    }
};

/**
 * Helper to normalize dates from different formats
 */
function cleanDate(d) {
    if (!d) return new Date(2099, 1, 1);
    if (d instanceof Date) return d;
    if (typeof d === 'string') {
        const m = d.match(/\d+/g);
        if (m) return new Date(m[0], m[1], m[2]);
    }
    return new Date();
}

/**
 * Formats date object to locale string
 */
function formatDate(dateObj) {
    if (!dateObj || dateObj.year === 2099) return "N/A";
    const d = cleanDate(dateObj);
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/**
 * Calculates days remaining until target date
 */
function calcularDias(fechaFinObj) {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const fin = cleanDate(fechaFinObj);
    const diff = fin - hoy;
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

/**
 * Generates HTML for progress bar
 */
function getProgressBar(progreso) {
    const percent = Math.min(100, Math.max(0, progreso || 0));
    return `
        <div class="flex items-center gap-2 justify-end">
            <div class="progress-bar-container">
                <div class="progress-bar-fill bg-indigo-500" style="width: ${percent}%"></div>
            </div>
            <span class="font-black text-indigo-600 text-xs">${percent}%</span>
        </div>`;
}

/**
 * Sorts global data by column
 */
function ordenarPor(colIndex) {
    ordenActual.asc = ordenActual.col === colIndex ? !ordenActual.asc : true;
    ordenActual.col = colIndex;
    
    DATOS_GLOBALES.sort((a, b) => {
        let valA = a.c[colIndex]?.v;
        let valB = b.c[colIndex]?.v;
        if (colIndex === 4 || colIndex === 5) { 
            valA = cleanDate(valA); 
            valB = cleanDate(valB); 
        }
        if (valA < valB) return ordenActual.asc ? -1 : 1;
        if (valA > valB) return ordenActual.asc ? 1 : -1;
        return 0;
    });
    renderizarTabla();
}

/**
 * Filters and renders the main activities table
 */
function renderizarTabla() {
    const eq = document.getElementById('filter-equipo').value;
    const es = document.getElementById('filter-estado').value;
    const al = document.getElementById('filter-alerta').value;
    const cuerpo = document.getElementById('tabla-cuerpo');
    const msj = document.getElementById('mensaje-vacio');
    
    let html = '';
    let contador = 0;

    DATOS_GLOBALES.forEach((row, i) => {
        const rEquipo = row.c[1]?.v || "";
        const rEstado = row.c[6]?.v || "";
        const dias = calcularDias(row.c[5]?.v);
        
        const passEq = (eq === 'ALL' || rEquipo === eq);
        const passEs = (es === 'ALL' || rEstado === es);
        
        let passAl = true;
        if (al === 'VENCIDO') passAl = (rEstado !== 'Completado' && dias < 0);
        if (al === 'PROXIMO') passAl = (rEstado !== 'Completado' && dias >= 0 && dias <= 3);

        if (passEq && passEs && passAl) {
            let alertClass = "";
            if (rEstado !== 'Completado') {
                if (dias < 0) alertClass = "vencido";
                else if (dias <= 3) alertClass = "vence-pronto";
            }

            html += `
                <tr class="row-animate ${alertClass} hover:bg-slate-50 transition-all" style="animation-delay: ${i * 0.01}s">
                    <td class="px-6 py-5 font-mono text-[11px] text-slate-400">${row.c[0]?.v}</td>
                    <td class="px-6 py-5">
                        <span class="${rEquipo === 'BACK' ? 'bg-indigo-600' : 'bg-slate-400'} text-white px-2 py-0.5 rounded text-[9px] font-black italic tracking-widest">${rEquipo}</span>
                    </td>
                    <td class="px-6 py-5 font-bold text-slate-800">${row.c[2]?.v}</td>
                    <td class="px-6 py-5 text-[11px] text-slate-500">${formatDate(row.c[4]?.v)}</td>
                    <td class="px-6 py-5 text-[11px] text-slate-500">${formatDate(row.c[5]?.v)}</td>
                    <td class="px-6 py-5">
                        <span class="flex items-center gap-2 font-bold text-slate-700 italic text-xs">
                            <span class="w-2 h-2 rounded-full ${rEstado === 'Completado' ? 'bg-emerald-500' : rEstado === 'En Proceso' ? 'bg-amber-400' : 'bg-red-500'}"></span>
                            ${rEstado}
                        </span>
                    </td>
                    <td class="px-6 py-5 text-right">${getProgressBar(row.c[8]?.v || 0)}</td>
                </tr>`;
            contador++;
        }
    });
    
    cuerpo.innerHTML = html;
    if (contador === 0) {
        cuerpo.classList.add('hidden');
        msj.classList.remove('hidden');
    } else {
        cuerpo.classList.remove('hidden');
        msj.classList.add('hidden');
    }
}

/**
 * Shows detailed view for specific stats
 */
window.mostrarDetalle = function(tipo, valor) {
    detalleActual = { tipo, valor };
    const panel = document.getElementById('detalle-stats');
    panel.classList.remove('hidden');
    document.getElementById('titulo-detalle').innerText = `${tipo}: ${valor}`;
    
    let html = '';
    DATOS_GLOBALES.forEach(r => {
        const valRow = (tipo === 'Estado') ? r.c[6]?.v : r.c[3]?.v;
        if (valRow === valor) {
            const dias = calcularDias(r.c[5]?.v);
            const estado = r.c[6]?.v;
            let rowClass = (estado !== 'Completado' && dias < 0) ? "vencido" : (estado !== 'Completado' && dias <= 3) ? "vence-pronto" : "";
            const diasTexto = (estado === 'Completado') ? "—" : (dias < 0 ? `Vencida (${Math.abs(dias)} d)` : `${dias} días`);

            html += `
                <tr class="${rowClass} transition-all">
                    <td class="py-4 px-4 font-bold text-slate-800">${r.c[2]?.v}</td>
                    <td class="py-4 px-4 text-xs font-medium">${formatDate(r.c[5]?.v)}</td>
                    <td class="py-4 px-4 text-xs font-black uppercase">${diasTexto}</td>
                    <td class="py-4 px-4 text-slate-500 italic text-xs">${r.c[3]?.v || 'N/A'}</td>
                    <td class="py-4 px-4 text-right">${getProgressBar(r.c[8]?.v || 0)}</td>
                </tr>`;
        }
    });
    document.getElementById('cuerpo-detalle').innerHTML = html;
};

/**
 * Sorts detail view table
 */
function ordenarDetalle(colIndex) {
    DATOS_GLOBALES.sort((a, b) => {
        let valA = a.c[colIndex]?.v;
        let valB = b.c[colIndex]?.v;
        if (colIndex === 5) { valA = cleanDate(valA); valB = cleanDate(valB); }
        return valA > valB ? 1 : -1;
    });
    mostrarDetalle(detalleActual.tipo, detalleActual.valor);
}

/**
 * Draws statistics charts
 */
function dibujarEstadisticas() {
    const cuenta = { 'Completado': 0, 'En Proceso': 0, 'Pendiente': 0 };
    DATOS_GLOBALES.forEach(r => { 
        const e = r.c[6]?.v; 
        if (cuenta[e] !== undefined) cuenta[e]++; 
    });
    
    const dataEstado = google.visualization.arrayToDataTable([
        ['Estado', 'Cantidad'],
        ['Completado', cuenta['Completado']],
        ['En Proceso', cuenta['En Proceso']],
        ['Pendiente', cuenta['Pendiente']]
    ]);
    
    const chartPie = new google.visualization.PieChart(document.getElementById('pie_estado'));
    google.visualization.events.addListener(chartPie, 'select', () => {
        const sel = chartPie.getSelection();
        if (sel.length > 0) mostrarDetalle('Estado', dataEstado.getValue(sel[0].row, 0));
    });
    
    chartPie.draw(dataEstado, { 
        pieHole: 0.5, 
        colors: ['#10b981', '#fbbf24', '#ef4444'], 
        chartArea: { width: '100%', height: '80%' }, 
        legend: { position: 'bottom' },
        fontName: 'Inter'
    });

    const respMap = {};
    DATOS_GLOBALES.forEach(r => { 
        const re = r.c[3]?.v || 'Sin Asignar'; 
        respMap[re] = (respMap[re] || 0) + 1; 
    });
    
    const dataResp = google.visualization.arrayToDataTable([
        ['Responsable', 'Tareas'], 
        ...Object.entries(respMap)
    ]);
    
    const chartBar = new google.visualization.BarChart(document.getElementById('bar_responsable'));
    google.visualization.events.addListener(chartBar, 'select', () => {
        const sel = chartBar.getSelection();
        if (sel.length > 0) mostrarDetalle('Responsable', dataResp.getValue(sel[0].row, 0));
    });
    
    chartBar.draw(dataResp, { 
        colors: ['#6366f1'], 
        chartArea: { width: '60%', height: '80%' }, 
        legend: 'none',
        fontName: 'Inter'
    });
}

function cerrarDetalle() { 
    document.getElementById('detalle-stats').classList.add('hidden'); 
}

/**
 * Draws Gantt chart
 */
function dibujarGantt() {
    const container = document.getElementById('gantt_div');
    container.innerHTML = ''; 
    if (DATOS_GLOBALES.length === 0) return;

    const data = new google.visualization.DataTable();
    data.addColumn('string', 'Task ID');
    data.addColumn('string', 'Task Name');
    data.addColumn('string', 'Resource');
    data.addColumn('date', 'Start Date');
    data.addColumn('date', 'End Date');
    data.addColumn('number', 'Duration');
    data.addColumn('number', 'Percent Complete');
    data.addColumn('string', 'Dependencies');

    const gRows = DATOS_GLOBALES.map(r => {
        let start = cleanDate(r.c[4]?.v);
        let end = cleanDate(r.c[5]?.v);
        
        // Ensure at least 1 day duration for visibility
        if (start.getTime() === end.getTime()) {
            end = new Date(start.getTime() + (23 * 60 * 60 * 1000) + (59 * 60 * 1000));
        }

        return [
            String(r.c[0]?.v), 
            `${r.c[0]?.v}. ${r.c[2]?.v}`, 
            r.c[1]?.v, 
            start, 
            end, 
            null, 
            r.c[8]?.v || 0, 
            null
        ];
    });

    data.addRows(gRows);
    const chart = new google.visualization.Gantt(container);
    
    const options = {
        height: gRows.length * 45 + 100,
        gantt: {
            trackHeight: 35,
            labelStyle: {
                fontName: 'Inter',
                fontSize: 12,
                color: '#1e293b'
            },
            palette: [
                { "color": "#4f46e5", "dark": "#3730a3", "light": "#e0e7ff" }, 
                { "color": "#94a3b8", "dark": "#64748b", "light": "#f1f5f9" }
            ]
        }
    };

    chart.draw(data, options);
}

// Global scope assignments for HTML event handlers
window.cambiarVista = cambiarVista;
window.intentarCargar = intentarCargar;
window.ordenarPor = ordenarPor;
window.renderizarTabla = renderizarTabla;
window.ordenarDetalle = ordenarDetalle;
window.cerrarDetalle = cerrarDetalle;

// Load initial data
window.onload = intentarCargar;
