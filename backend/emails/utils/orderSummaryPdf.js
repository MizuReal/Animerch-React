const PDFDocument = require('pdfkit');

function formatCurrency(n) {
  const value = Number(n || 0);
  const locale = process.env.BRAND_LOCALE || 'en-PH';
  try {
    const formatted = value.toLocaleString(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `PHP ${formatted}`;
  } catch {
    return `PHP ${value.toFixed(2)}`;
  }
}

function buildOrderSummaryPdf({ user, transaction, brand = {} }) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));

      const brandName = brand.name || process.env.BRAND_NAME || 'Animemerch';
      const brandSupport = brand.support || process.env.SUPPORT_EMAIL || 'support@example.com';

      // Header
      doc
        .fontSize(20)
        .text(brandName, { align: 'left' })
        .moveDown(0.3)
        .fontSize(10)
        .fillColor('#666')
        .text(`Order Summary (Invoice)`, { align: 'left' })
        .text(`Order ID: ${transaction?._id}`, { align: 'left' })
        .text(`Date: ${new Date(transaction?.createdAt || Date.now()).toLocaleString()}`, { align: 'left' })
        .text(`Status: ${String(transaction?.status || '')}`)
        .moveDown();

      doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#ddd').stroke();
      doc.moveDown();

      // Customer & Shipping
      doc
        .fillColor('#000')
        .fontSize(12)
        .text('Customer', { continued: true })
        .fontSize(12)
        .text('     Shipping', { align: 'left' })
        .moveDown(0.4)
        .fontSize(10)
        .fillColor('#333')
        .text(`${user?.username || ''} <${user?.email || ''}>`)
        .moveDown(0.4)
        .text(`${transaction?.shippingAddress || 'N/A'}`)
        .moveDown(0.2)
        .text(`Contact: ${transaction?.contactPhone || 'N/A'}`)
        .moveDown();

      // Items table header
      const startY = doc.y + 10;
      doc
        .fontSize(11)
        .fillColor('#000')
        .text('Item', 50, startY, { width: 260 })
        .text('Qty', 320, startY, { width: 50, align: 'right' })
        .text('Unit', 380, startY, { width: 80, align: 'right' })
        .text('Subtotal', 470, startY, { width: 75, align: 'right' });
      doc.moveTo(50, startY + 15).lineTo(545, startY + 15).strokeColor('#ddd').stroke();

      let y = startY + 25;
      const items = Array.isArray(transaction?.items) ? transaction.items : [];
      doc.fontSize(10).fillColor('#333');
      for (const it of items) {
        const name = it?.name || 'Item';
        const qty = Number(it?.quantity || 0);
        const unit = Number(it?.price || 0);
        const subtotal = qty * unit;

        doc.text(name, 50, y, { width: 260 });
        doc.text(String(qty), 320, y, { width: 50, align: 'right' });
        doc.text(formatCurrency(unit), 380, y, { width: 80, align: 'right' });
        doc.text(formatCurrency(subtotal), 470, y, { width: 75, align: 'right' });
        y += 18;

        if (y > 740) {
          doc.addPage();
          y = 60;
        }
      }

      // Totals
      if (y > 680) {
        doc.addPage();
        y = 60;
      }
      doc.moveTo(50, y + 5).lineTo(545, y + 5).strokeColor('#ddd').stroke();
      y += 15;

      const totalAmount = Number(transaction?.totalAmount || 0);
      doc.fontSize(11).fillColor('#000');
      doc.text('Total', 380, y, { width: 80, align: 'right' });
      doc.text(formatCurrency(totalAmount), 470, y, { width: 75, align: 'right' });
      y += 20;

      // Delivery status (if delivered) - small block above notes
      if (String(transaction?.status || '').toLowerCase() === 'delivered') {
        doc.moveDown(0.6);
        doc.fontSize(11).fillColor('#000').text('Delivery Status');
        const deliveredAt = transaction?.deliveredAt ? new Date(transaction.deliveredAt).toLocaleString() : new Date().toLocaleString();
        doc.fontSize(10).fillColor('#333').text(`Delivered on: ${deliveredAt}`);
        y = doc.y;
      }

      // Notes: place inside a light bordered box for clarity
      if (transaction?.notes) {
        const boxX = 50;
        const boxWidth = 495;
        const headerY = doc.y + 10;

        doc.fontSize(11).fillColor('#000').text('Notes', boxX, headerY);
        const contentStartY = doc.y + 6;

        doc.fontSize(10).fillColor('#333').text(String(transaction.notes), boxX, contentStartY, { width: boxWidth });
        const contentEndY = doc.y;

        // Draw a subtle border around the notes area
        try {
          doc.save();
          doc.lineWidth(0.6).strokeColor('#e6e6e6').rect(boxX - 6, headerY - 6, boxWidth + 12, contentEndY - headerY + 12).stroke();
          doc.restore();
        } catch (e) {
          // ignore drawing errors and continue
        }

        y = doc.y;
      }

      // Footer: anchor to bottom of page for consistent placement
      const footerText = `Thank you for shopping with ${brandName}. For support, contact ${brandSupport}.`;
      const footerY = doc.page.height - 80;
      if (y > footerY - 20) {
        doc.addPage();
      }
      // Draw footer centered at bottom with fixed width
      doc.fontSize(9).fillColor('#666').text(footerText, 50, doc.page.height - 80, { align: 'center', width: 495 });

      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

module.exports = { buildOrderSummaryPdf };
