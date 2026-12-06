
import { jsPDF } from "jspdf";

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

const formatDate = (date) =>
  date
    ? new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

export default function generateInvoicePDF(invoice) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const left = 18;
  const right = pageWidth - 18;
  let y = 20;

  const addText = (text, x, top, options = {}) => {
    doc.text(String(text ?? ""), x, top, options);
  };

  // Header
  doc.setFillColor(39, 35, 72);
  doc.rect(0, 0, pageWidth, 48, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(23);
  addText("FreelanceFlow", left, 23);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  addText("Professional Invoice", left, 32);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(21);
  addText("INVOICE", right, 24, { align: "right" });

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  addText(invoice.invoiceNumber, right, 33, { align: "right" });

  // Invoice and client details
  y = 65;
  doc.setTextColor(45, 43, 65);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  addText("BILL TO", left, y);
  addText("INVOICE DETAILS", 115, y);

  y += 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  addText(invoice.client?.name || "Client", left, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  let clientY = y + 7;
  const clientLines = [
    invoice.client?.company,
    invoice.client?.email,
    invoice.client?.phone,
    invoice.client?.address,
  ].filter(Boolean);

  clientLines.forEach((line) => {
    addText(line, left, clientY);
    clientY += 6;
  });

  const detailLines = [
    ["Invoice Number", invoice.invoiceNumber],
    ["Issue Date", formatDate(invoice.issueDate)],
    ["Due Date", formatDate(invoice.dueDate)],
    ["Status", invoice.status],
  ];

  let detailY = y;
  detailLines.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    addText(`${label}:`, 115, detailY);
    doc.setFont("helvetica", "normal");
    addText(String(value ?? "—"), right, detailY, { align: "right" });
    detailY += 7;
  });

  // Project
  y = Math.max(clientY, detailY) + 10;
  if (invoice.project?.title) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    addText("Project:", left, y);
    doc.setFont("helvetica", "normal");
    addText(invoice.project.title, left + 23, y);
    y += 12;
  }

  // Items table header
  const descriptionX = left + 2;
  const qtyX = 125;
  const rateX = 153;
  const amountX = right - 2;

  doc.setFillColor(242, 240, 249);
  doc.roundedRect(left, y, pageWidth - 36, 11, 2, 2, "F");

  doc.setTextColor(55, 51, 80);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  addText("DESCRIPTION", descriptionX, y + 7);
  addText("QTY", qtyX, y + 7, { align: "right" });
  addText("RATE", rateX, y + 7, { align: "right" });
  addText("AMOUNT", amountX, y + 7, { align: "right" });

  y += 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(70, 68, 86);

  (invoice.items || []).forEach((item) => {
    const description = doc.splitTextToSize(
      item.description || "Item",
      85
    );
    const rowHeight = Math.max(9, description.length * 5);

    if (y + rowHeight > pageHeight - 65) {
      doc.addPage();
      y = 22;
    }

    addText(description, descriptionX, y);
    addText(item.quantity, qtyX, y, { align: "right" });
    addText(formatCurrency(item.rate), rateX, y, { align: "right" });
    addText(
      formatCurrency(item.quantity * item.rate),
      amountX,
      y,
      { align: "right" }
    );

    y += rowHeight + 5;
    doc.setDrawColor(232, 230, 239);
    doc.line(left, y - 2, right, y - 2);
  });

  // Totals
  y += 8;
  if (y > pageHeight - 55) {
    doc.addPage();
    y = 25;
  }

  const totalsX = 125;
  const addTotal = (label, value, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(bold ? 11 : 10);
    doc.setTextColor(55, 51, 80);
    addText(label, totalsX, y);
    addText(value, right, y, { align: "right" });
    y += 8;
  };

  addTotal("Subtotal", formatCurrency(invoice.subtotal));
  addTotal(
    `Tax (${Number(invoice.taxRate) || 0}%)`,
    formatCurrency(invoice.taxAmount)
  );

  doc.setDrawColor(100, 83, 210);
  doc.line(totalsX, y - 3, right, y - 3);
  y += 4;
  addTotal("TOTAL", formatCurrency(invoice.totalAmount), true);

  // Notes
  if (invoice.notes) {
    y += 8;
    if (y > pageHeight - 35) {
      doc.addPage();
      y = 25;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    addText("Notes", left, y);
    y += 7;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const noteLines = doc.splitTextToSize(invoice.notes, pageWidth - 36);
    doc.text(noteLines, left, y);
  }

  // Footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(225, 223, 234);
    doc.line(left, pageHeight - 18, right, pageHeight - 18);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(130, 128, 145);
    addText("Thank you for your business!", left, pageHeight - 11);
    addText(
      `Page ${page} of ${pageCount}`,
      right,
      pageHeight - 11,
      { align: "right" }
    );
  }

  doc.save(`${invoice.invoiceNumber || "invoice"}.pdf`);
}
