import type { InvestmentReadinessReportContent } from '@bluehub/shared';
import PDFDocument from 'pdfkit';

export async function renderReadinessReportPdf(
  report: InvestmentReadinessReportContent,
  statusLabel: string,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err: Error) => reject(err));

    const { sections } = report;

    doc.fontSize(18).fillColor('#0b2545').text('BlueHub — Investment-Readiness Report');
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#475569')
      .text(`Enterprise: ${sections.businessOverview.name}${report.isDemoData ? ' [SYNTHETIC DEMO]' : ''}`)
      .text(`Generated: ${report.generatedAt.slice(0, 10)} | Status: ${statusLabel}`)
      .text(
        `Period Analysed: ${report.periodStart ?? 'N/A'} to ${report.periodEnd ?? 'N/A'}`,
      );

    doc.moveDown(0.5);
    doc.fontSize(9).fillColor('#991b1b').text(`DISCLAIMER: ${report.disclaimer}`);

    const heading = (title: string): void => {
      doc.moveDown(0.8);
      doc.fontSize(12).fillColor('#0369a1').text(title);
      doc.moveDown(0.2);
      doc.fontSize(10).fillColor('#1e293b');
    };

    const fmt = (val: number | null, currency: string): string =>
      val === null
        ? 'Not available'
        : `${currency} ${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    heading('1. Business Overview');
    doc.text(sections.businessOverview.description);
    doc.text(
      `Location: ${sections.businessOverview.county}${sections.businessOverview.town ? `, ${sections.businessOverview.town}` : ''} | Stage: ${sections.businessOverview.stage} | Completeness: ${sections.businessOverview.profileCompletenessPercent}%`,
    );
    doc.moveDown(0.2).text(sections.businessOverview.overviewNarrative);

    heading('2. Sector and Business Category');
    doc.text(
      `${sections.sectorAndCategory.sectorName} — ${sections.sectorAndCategory.categoryName}`,
    );
    doc.text(sections.sectorAndCategory.sectorContextCommentary);

    heading('3. Products and Services');
    doc.text(
      `Offerings: ${sections.productsAndServices.productsServices.join(', ') || 'None specified'}`,
    );
    doc.text(
      `Target Customers: ${sections.productsAndServices.targetCustomers ?? 'Not specified'}`,
    );

    heading('4. Available Performance Indicators (Deterministic)');
    const perf = sections.performanceIndicators;
    doc.text(`Total Records Analysed: ${perf.totalRecords}`);
    doc.text(`Total Revenue: ${fmt(perf.totalRevenue, perf.currency)}`);
    doc.text(`Total Expenses: ${fmt(perf.totalExpenses, perf.currency)}`);
    doc.text(
      `Operating Surplus: ${fmt(perf.operatingSurplus, perf.currency)}${perf.surplusMarginPercent !== null ? ` (${perf.surplusMarginPercent}% margin)` : ''}`,
    );

    heading('5. Monthly Revenue and Expense Trends');
    if (sections.revenueAndExpenseTrends.length === 0) {
      doc.text('No monthly financial records available for trend calculation.');
    } else {
      for (const m of sections.revenueAndExpenseTrends) {
        doc.text(
          `${m.month}: Revenue ${fmt(m.revenue, perf.currency)} | Expenses ${fmt(m.expenses, perf.currency)} | Surplus ${fmt(m.operatingSurplus, perf.currency)}`,
        );
      }
    }

    heading('6. Operational Information');
    doc.text(
      `Capacity: ${sections.operationalInformation.operationalCapacity ?? 'Not specified'} | Employees: ${sections.operationalInformation.employeeCount ?? 'Not specified'}`,
    );
    doc.text(
      `Operational Logs: ${sections.operationalInformation.operationalIndicators.operationalRecordCount} | Inventory Logs: ${sections.operationalInformation.operationalIndicators.inventoryRecordCount}`,
    );

    heading('7. Growth Objectives');
    doc.text(sections.growthObjectives ?? 'Not yet specified.');

    heading('8. Funding or Partnership Requirements');
    const fund = sections.fundingOrPartnershipRequirements;
    doc.text(`Seeking Funding: ${fund.seekingFunding ? 'Yes' : 'No'}`);
    if (fund.seekingFunding) {
      doc.text(
        `Requested Range: ${fmt(fund.fundingAmountMin, fund.currency)} to ${fmt(fund.fundingAmountMax, fund.currency)}`,
      );
      doc.text(`Funding Purpose: ${fund.fundingPurpose ?? 'Not specified'}`);
    }
    doc.text(
      `Partnership Interests: ${fund.partnershipInterests.join(', ') || 'None specified'}`,
    );

    heading('9. Strengths Supported by Available Information');
    sections.strengthsSupportedByData.forEach((s) => doc.text(`• ${s}`));

    heading('10. Identified Information Gaps');
    sections.identifiedInformationGaps.forEach((g) => doc.text(`• ${g}`));

    heading('11. Areas Requiring Further Assessment');
    sections.areasRequiringFurtherAssessment.forEach((a) => doc.text(`• ${a}`));

    doc.end();
  });
}

