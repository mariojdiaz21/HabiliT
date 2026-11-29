import React, { useState, useEffect, useMemo } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppShell } from '@/components/habilit/AppShell';

export const Route = createFileRoute('/consultar')({
  component: Consultar,
});

interface Reporte {
  id: string;
  alumno: string;
  edad: number;
  fecha: string;
  institucion: string;
  grado: string;
  nombreEncargado: string;
  parentescoEncargado: string;
  correoEncargado: string;
  telefonoEncargado: string;
  carnet: string;
  tutor: string;
  cursos: string[];
  observaciones: string;
  comentarios: string;
  recomendaciones: string;
  criterios: { [key: string]: number };
  creadoPor: string;
  creadoEn: string;
}

function Consultar() {
  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [institucionFiltro, setInstitucionFiltro] = useState('');
  const [alumnoFiltro, setAlumnoFiltro] = useState('');
  const [loadingAction, setLoadingAction] = useState<{ id: string; type: 'pdf' | 'email' } | null>(null);

  useEffect(() => {
    cargarReportes();
  }, []);

  const cargarReportes = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/reportes');
      const data = await res.json();
      setReportes(data);
    } catch (error) {
      console.error('Error al cargar reportes:', error);
    }
  };

  const institucionesDisponibles = useMemo(() => {
    const setInst = new Set(reportes.map(r => r.institucion).filter(Boolean));
    return Array.from(setInst);
  }, [reportes]);

  const alumnosDisponibles = useMemo(() => {
    if (!institucionFiltro) return [];
    const filtradosPorInst = reportes.filter(r => r.institucion === institucionFiltro);
    const setAlumnos = new Set(filtradosPorInst.map(r => r.alumno).filter(Boolean));
    return Array.from(setAlumnos);
  }, [reportes, institucionFiltro]);

  const handleInstitucionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setInstitucionFiltro(e.target.value);
    setAlumnoFiltro('');
  };

  const generarPdfBlob = (reporte: Reporte): Blob => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFillColor(15, 76, 92);
    doc.rect(0, 0, pageWidth, 12, 'F');
    doc.setFillColor(242, 193, 46);
    doc.rect(0, 12, pageWidth, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(15, 76, 92);
    doc.text('HABILIT', 14, 24);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Aprendizaje sin barreras para todos', 14, 29);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text('REPORTE DE SEGUIMIENTO', pageWidth - 14, 24, { align: 'right' });
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Fecha: ${reporte.fecha}`, pageWidth - 14, 29, { align: 'right' });

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, 34, pageWidth - 14, 34);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, 38, pageWidth - 28, 34, 1.5, 1.5, 'FD');
    doc.setFillColor(242, 193, 46);
    doc.rect(14, 38, 2, 34, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 76, 92);
    doc.text('DATOS DEL ALUMNO', 20, 46);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Alumno: ${reporte.alumno}`, 20, 54);
    doc.text(`Edad: ${reporte.edad} años`, 20, 61);
    doc.text(`Carnet: ${reporte.carnet}`, 20, 68);

    doc.text(`Institución: ${reporte.institucion}`, 110, 54);
    doc.text(`Grado: ${reporte.grado}`, 110, 61);
    doc.text(`Tutor: ${reporte.tutor}`, 110, 68);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, 76, pageWidth - 28, 26, 1.5, 1.5, 'FD');
    doc.setFillColor(15, 76, 92);
    doc.rect(14, 76, 2, 26, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 76, 92);
    doc.text('CONTACTO DEL ENCARGADO', 20, 84);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Encargado: ${reporte.nombreEncargado} (${reporte.parentescoEncargado})`, 20, 92);
    doc.text(`Correo: ${reporte.correoEncargado}`, 110, 92);

    const criteriosRows = Object.entries(reporte.criterios || {}).map(([key, value]) => {
      const criterioCapitalizado = key.charAt(0).toUpperCase() + key.slice(1);
      return [criterioCapitalizado, `${value}%`];
    });
    
    autoTable(doc, {
      startY: 106,
      head: [['Criterio Evaluado', 'Puntuación']],
      body: criteriosRows,
      theme: 'grid',
      headStyles: { fillColor: [15, 76, 92], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5, cellPadding: 4 },
      bodyStyles: { textColor: [51, 65, 85], fontSize: 8.5, cellPadding: 3 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: { 1: { halign: 'center', fontStyle: 'bold', textColor: [15, 76, 92] } },
      margin: { left: 14, right: 14 },
    });

    let finalY = (doc as any).lastAutoTable.finalY + 8;

    if (finalY > 230) {
      doc.addPage();
      finalY = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 76, 92);
    doc.text('Cursos Asociados:', 14, finalY);
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text((reporte.cursos || []).join(', '), 14, finalY + 5);

    finalY += 12;

    const renderTextBox = (titulo: string, contenido: string) => {
      if (finalY > 240) {
        doc.addPage();
        finalY = 20;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 76, 92);
      doc.text(titulo, 14, finalY);
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      
      const splitText = doc.splitTextToSize(contenido || 'Sin registros.', pageWidth - 30);
      const boxHeight = (splitText.length * 4) + 6;
      
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(14, finalY + 2, pageWidth - 28, boxHeight, 1, 1, 'FD');
      doc.setFillColor(242, 193, 46);
      doc.rect(14, finalY + 2, 1.5, boxHeight, 'F');

      doc.text(splitText, 19, finalY + 8);
      finalY += boxHeight + 8;
    };

    renderTextBox('Observaciones:', reporte.observaciones);
    renderTextBox('Comentarios:', reporte.comentarios);
    renderTextBox('Recomendaciones:', reporte.recomendaciones);

    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text('HabiliT · Aprendizaje sin barreras para todos', 14, 288);
      doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, 288, { align: 'right' });
    }

    return doc.output('blob');
  };

  const manejarDescargarPdf = (reporte: Reporte) => {
    try {
      setLoadingAction({ id: reporte.id, type: 'pdf' });
      const pdfBlob = generarPdfBlob(reporte);

      const blob = new Blob([pdfBlob], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Reporte_${reporte.alumno.replace(/\s+/g, '_')}_${reporte.fecha}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error al generar PDF:', error);
      alert('Ocurrió un error al generar el PDF.');
    } finally {
      setLoadingAction(null);
    }
  };

  const manejarEnviarCorreo = async (reporte: Reporte) => {
    try {
      setLoadingAction({ id: reporte.id, type: 'email' });
      const pdfBlob = generarPdfBlob(reporte);

      const formData = new FormData();
      formData.append('archivo_pdf', pdfBlob, `Reporte_${reporte.alumno.replace(/\s+/g, '_')}_${reporte.fecha}.pdf`);

      const res = await fetch(`http://localhost:8000/api/reportes/${reporte.id}/enviar-correo`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (res.ok) {
        alert(`Reporte enviado con éxito a ${reporte.correoEncargado}.`);
      } else {
        alert(`Error al enviar el correo: ${data.detail || 'Error desconocido'}`);
      }
    } catch (error) {
      console.error('Error en proceso de envío de correo:', error);
      alert('Ocurrió un error al enviar el correo.');
    } finally {
      setLoadingAction(null);
    }
  };

  const reportesFiltrados = useMemo(() => {
    if (!institucionFiltro) return [];
    return reportes.filter(r => {
      const coincideInstitucion = r.institucion === institucionFiltro;
      const coincideAlumno = alumnoFiltro === '' || r.alumno === alumnoFiltro;
      return coincideInstitucion && coincideAlumno;
    });
  }, [reportes, institucionFiltro, alumnoFiltro]);

  return (
    <AppShell title="Consultar Reportes" subtitle="Selecciona una institución educativa y un alumno para revisar sus reportes.">
      <div className="space-y-6">
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-card p-4 rounded-2xl border shadow-soft">
          <div>
            <label className="block text-xs font-bold text-petrol uppercase tracking-wider mb-2">
              1. Filtrar por Institución Educativa
            </label>
            <select
              value={institucionFiltro}
              onChange={handleInstitucionChange}
              className="w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-petrol bg-background text-foreground text-sm font-medium"
            >
              <option value="">Seleccione una institución...</option>
              {institucionesDisponibles.map((inst, idx) => (
                <option key={idx} value={inst}>{inst}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-petrol uppercase tracking-wider mb-2">
              2. Seleccionar Alumno
            </label>
            <select
              value={alumnoFiltro}
              onChange={(e) => setAlumnoFiltro(e.target.value)}
              disabled={!institucionFiltro}
              className="w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-petrol bg-background text-foreground text-sm font-medium disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
            >
              <option value="">
                {institucionFiltro ? 'Todos los alumnos de la institución' : 'Primero seleccione una institución...'}
              </option>
              {alumnosDisponibles.map((alumno, idx) => (
                <option key={idx} value={alumno}>{alumno}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto bg-white rounded-2xl shadow-soft border">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-600 uppercase tracking-wider">Fecha</th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-600 uppercase tracking-wider">Alumno</th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-600 uppercase tracking-wider">Carnet</th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-600 uppercase tracking-wider">Institución</th>
                <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-600 uppercase tracking-wider">Encargado</th>
                <th className="px-6 py-3.5 text-right text-xs font-bold text-gray-600 uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {reportesFiltrados.map((reporte) => (
                <tr key={reporte.id} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{reporte.fecha}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-petrol">{reporte.alumno}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{reporte.carnet}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{reporte.institucion}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{reporte.nombreEncargado}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                    
                    <button
                      onClick={() => manejarDescargarPdf(reporte)}
                      disabled={loadingAction?.id === reporte.id}
                      className="bg-sky-600 text-white px-3 py-2 rounded-xl text-xs font-bold hover:bg-sky-700 disabled:bg-gray-300 transition shadow-sm inline-flex items-center gap-1"
                    >
                      {loadingAction?.id === reporte.id && loadingAction?.type === 'pdf' ? 'Generando...' : 'Ver PDF'}
                    </button>

                    <button
                      onClick={() => manejarEnviarCorreo(reporte)}
                      disabled={loadingAction?.id === reporte.id}
                      className="bg-emerald-600 text-white px-3 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 disabled:bg-gray-300 transition shadow-sm inline-flex items-center gap-1"
                    >
                      {loadingAction?.id === reporte.id && loadingAction?.type === 'email' ? 'Enviando...' : 'Enviar Correo'}
                    </button>

                  </td>
                </tr>
              ))}
              {reportesFiltrados.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-gray-500 font-medium">
                    {!institucionFiltro 
                      ? 'Por favor, seleccione una institución educativa para comenzar la consulta.' 
                      : 'No se encontraron reportes para los criterios seleccionados.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>
    </AppShell>
  );
}