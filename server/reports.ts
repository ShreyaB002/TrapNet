import PDFDocument from 'pdfkit';
import type { InvestigationNote, ThreatEvent, ThreatSession } from '../shared/types.ts';

export function buildInvestigationPdfBuffer(params: {
  session: ThreatSession;
  timeline: ThreatEvent[];
  notes: InvestigationNote[];
  generatedBy: string;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const { session, timeline, notes, generatedBy } = params;
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      bufferPages: true,
      info: {
        Title: `TrapNet Investigation Report - ${session.id}`,
        Author: generatedBy,
        Subject: `Deception Threat Investigation for ${session.sourceIp}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err: Error) => reject(err));

    const NAVY = '#20243A';
    const INDIGO = '#4135C8';
    const BODY = '#555B6C';
    const MUTED = '#858A98';
    const BORDER = '#DCD8CC';
    const IVORY = '#F8F7F2';
    const CREAM = '#F5F3EC';

    const sevColors: Record<string, string> = {
      critical: '#D94A50',
      high: '#E88A45',
      medium: '#D5A83E',
      low: '#48A77B',
    };

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Header Banner
    doc.rect(48, 42, pageWidth, 68).fill(NAVY);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(20).text('TrapNet Investigation Summary', 66, 58);
    doc
      .fillColor('#D8D1FA')
      .font('Helvetica')
      .fontSize(10)
      .text(
        `Deception-Driven Threat Detection Platform  |  Generated ${new Date().toISOString()}  |  Operator: ${generatedBy}`,
        66,
        86
      );

    doc.y = 128;

    // Data Origin Notice
    const originText = session.isSimulated
      ? 'TELEMETRY ORIGIN: SIMULATED DEMO DATA (Explicitly generated for demonstration)'
      : 'TELEMETRY ORIGIN: REAL CAPTURED SENSOR TELEMETRY';
    doc.rect(48, doc.y, pageWidth, 24).fill(session.isSimulated ? '#EEEAFE' : '#DDF2E5');
    doc
      .fillColor(session.isSimulated ? INDIGO : '#286C4C')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(originText, 60, doc.y + 7);
    doc.y += 38;

    // Section 1: Session Overview
    doc.fillColor(INDIGO).font('Helvetica-Bold').fontSize(11).text('01. SESSION OVERVIEW', 48, doc.y);
    doc.moveDown(0.4);

    const overviewTop = doc.y;
    doc.rect(48, overviewTop, pageWidth, 92).fillAndStroke(IVORY, BORDER);

    const col1X = 62;
    const col2X = 310;
    let rowY = overviewTop + 12;

    const drawKv = (x: number, y: number, k: string, v: string, valColor = NAVY) => {
      doc.fillColor(MUTED).font('Helvetica').fontSize(8.5).text(k, x, y);
      doc.fillColor(valColor).font('Helvetica-Bold').fontSize(10).text(v, x, y + 11, { width: 225 });
    };

    drawKv(col1X, rowY, 'Session Identifier', session.id);
    drawKv(col2X, rowY, 'Source IP Address', session.sourceIp);
    rowY += 28;

    drawKv(col1X, rowY, 'Target Decoy Service', `${session.honeypotName} (${session.protocol})`);
    drawKv(
      col2X,
      rowY,
      'Overall Severity / Status',
      `${session.overallSeverity.toUpperCase()}  ·  ${session.investigationStatus.toUpperCase()}`,
      sevColors[session.overallSeverity] || NAVY
    );
    rowY += 28;

    drawKv(col1X, rowY, 'First Seen -> Last Seen', `${session.firstSeen}  ->  ${session.lastSeen}`);
    drawKv(
      col2X,
      rowY,
      'Origin Geolocation',
      session.geoVerified
        ? `${session.sourceCity}, ${session.sourceCountry} (Verified)`
        : session.isSimulated
        ? 'Simulated Demo Origin'
        : 'Unverified / Unknown Geolocation'
    );

    doc.y = overviewTop + 108;

    // Section 2: Explainable Risk Score
    doc.fillColor(INDIGO).font('Helvetica-Bold').fontSize(11).text('02. EXPLAINABLE RISK SCORE BREAKDOWN', 48, doc.y);
    doc.moveDown(0.35);

    doc
      .fillColor(NAVY)
      .font('Helvetica-Bold')
      .fontSize(22)
      .text(`${session.riskScore} / 100`, 48, doc.y, { continued: true })
      .font('Helvetica')
      .fontSize(10)
      .fillColor(BODY)
      .text('   Composite Triage Risk Score (Five Documented Factors)');
    doc.moveDown(0.4);

    for (const factor of session.riskBreakdown.factors) {
      if (doc.y > 700) doc.addPage();
      const barY = doc.y;
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(9.5).text(factor.label, 48, barY);
      doc
        .fillColor(INDIGO)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(`${factor.score} / ${factor.maxScore} pts`, 48, barY, {
          width: pageWidth,
          align: 'right',
        });

      const trackY = barY + 13;
      const fillW = Math.max(2, (factor.score / factor.maxScore) * pageWidth);
      doc.rect(48, trackY, pageWidth, 6).fill('#ECE9DF');
      doc.rect(48, trackY, fillW, 6).fill(INDIGO);

      doc
        .fillColor(BODY)
        .font('Helvetica')
        .fontSize(8.5)
        .text(factor.explanation, 48, trackY + 9, { width: pageWidth });
      doc.y = trackY + 26;
    }

    doc
      .fillColor(MUTED)
      .font('Helvetica-Oblique')
      .fontSize(8.5)
      .text(session.riskBreakdown.summary, 48, doc.y, { width: pageWidth });
    doc.moveDown(1.1);

    // Section 3: MITRE ATT&CK Mapping
    if (doc.y > 670) doc.addPage();
    doc.fillColor(INDIGO).font('Helvetica-Bold').fontSize(11).text('03. MITRE ATT&CK EVIDENCE MAPPING', 48, doc.y);
    doc.moveDown(0.4);

    if (session.mitreTechniques.length === 0) {
      doc
        .fillColor(BODY)
        .font('Helvetica')
        .fontSize(9.5)
        .text('No confirmed MITRE ATT&CK techniques mapped due to limited supporting telemetry.', 48, doc.y);
      doc.moveDown(0.8);
    } else {
      for (const m of session.mitreTechniques) {
        if (doc.y > 700) doc.addPage();
        const boxY = doc.y;
        doc.rect(48, boxY, pageWidth, 46).fillAndStroke(CREAM, BORDER);
        doc
          .fillColor(INDIGO)
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text(`${m.techniqueId} — ${m.techniqueName}`, 58, boxY + 8);
        doc
          .fillColor(MUTED)
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .text(m.tactic, 58, boxY + 8, { width: pageWidth - 20, align: 'right' });
        doc
          .fillColor(BODY)
          .font('Helvetica')
          .fontSize(8.5)
          .text(`Evidence: ${m.evidenceSummary}`, 58, boxY + 24, { width: pageWidth - 20 });
        doc.y = boxY + 54;
      }
      doc.moveDown(0.4);
    }

    // Section 4: Chronological Attack Timeline
    if (doc.y > 650) doc.addPage();
    doc.fillColor(INDIGO).font('Helvetica-Bold').fontSize(11).text('04. CHRONOLOGICAL ATTACK TIMELINE', 48, doc.y);
    doc.moveDown(0.4);

    for (let i = 0; i < timeline.length; i++) {
      const ev = timeline[i];
      if (doc.y > 700) doc.addPage();
      const itemY = doc.y;
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(`${i + 1}. ${ev.eventCategory}  [${ev.severity.toUpperCase()}]`, 48, itemY);
      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(8.5)
        .text(ev.timestamp, 48, itemY, { width: pageWidth, align: 'right' });

      doc
        .fillColor(BODY)
        .font('Helvetica')
        .fontSize(9)
        .text(ev.summary, 60, itemY + 13, { width: pageWidth - 12 });

      if (ev.commandOrPath) {
        doc
          .fillColor(INDIGO)
          .font('Courier')
          .fontSize(8.5)
          .text(`Payload/Cmd: ${ev.commandOrPath}`, 60, doc.y + 2, { width: pageWidth - 12 });
      }
      doc.moveDown(0.6);
    }

    // Section 5: Analyst Investigation Notes
    if (doc.y > 670) doc.addPage();
    doc.moveDown(0.4);
    doc.fillColor(INDIGO).font('Helvetica-Bold').fontSize(11).text('05. ANALYST INVESTIGATION NOTES', 48, doc.y);
    doc.moveDown(0.4);

    if (notes.length === 0) {
      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(9)
        .text('No analyst investigation notes were recorded for this session.', 48, doc.y);
    } else {
      for (const n of notes) {
        if (doc.y > 700) doc.addPage();
        doc
          .fillColor(NAVY)
          .font('Helvetica-Bold')
          .fontSize(9)
          .text(`${n.authorName} (${n.authorEmail}) · ${n.createdAt}`, 48, doc.y);
        doc
          .fillColor(BODY)
          .font('Helvetica')
          .fontSize(9.5)
          .text(n.note, 56, doc.y + 2, { width: pageWidth - 8 });
        doc.moveDown(0.6);
      }
    }

    // Add page numbers to all buffered pages
    const pageRange = doc.bufferedPageRange();
    for (let i = 0; i < pageRange.count; i++) {
      doc.switchToPage(i);
      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(8)
        .text(
          `TrapNet Deception SOC Report  ·  Session ${session.id}  ·  Page ${i + 1} of ${pageRange.count}`,
          48,
          doc.page.height - 36,
          { width: pageWidth, align: 'center' }
        );
    }

    doc.end();
  });
}
