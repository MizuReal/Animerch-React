function formatCurrency(amount) {
  const n = Number(amount || 0);
  return `₱${n.toFixed(2)}`;
}

function shortOrderId(id) {
  if (!id) return '';
  const s = String(id);
  return s.slice(-6).toUpperCase();
}

function titleForStatus(status) {
  switch (status) {
    case 'shipped':
      return 'Order Shipped';
    case 'completed':
      return 'Order Delivered';
    case 'cancelled':
      return 'Order Cancelled';
    default:
      return 'Order Update';
  }
}

function leadForStatus(status) {
  switch (status) {
    case 'shipped':
      return 'Good news! Your order is on the way.';
    case 'completed':
      return 'Your order has been delivered. We hope you enjoy it!';
    case 'cancelled':
      return 'Your order has been cancelled.';
    default:
      return 'There is an update regarding your order.';
  }
}

function buildOrderStatusUpdate({ user, transaction }) {
  const brand = process.env.BRAND_NAME || 'Animemerch';
  const orderNo = shortOrderId(transaction?._id);
  const title = titleForStatus(transaction?.status);
  const lead = leadForStatus(transaction?.status);
  const subject = `${brand} ${title} #${orderNo}`;

  const subtotal = Number(transaction?.totalAmount || 0);
  const greetingName = user?.username || user?.email || 'Customer';

    // Build product details table (used for completed/delivered and cancelled emails)
    let productsTable = '';
    let itemsSubtotal = 0;
    if (Array.isArray(transaction?.items) && transaction.items.length > 0) {
      itemsSubtotal = transaction.items.reduce((s, it) => s + (Number(it.price || 0) * Number(it.quantity || 0)), 0);
      productsTable = `
        <div style="margin:24px 0 0 0;">
          <table width="100%" cellpadding="6" cellspacing="0" style="border-collapse:collapse; font-size:14px; color:#374151; background:#f9fafb; border-radius:6px;">
            <thead>
            <tr style="background:#f3f4f6;">
              <th align="left" style="border-bottom:1px solid #e5e7eb;">Product</th>
              <th align="right" style="border-bottom:1px solid #e5e7eb;">Quantity</th>
              <th align="right" style="border-bottom:1px solid #e5e7eb;">Price per unit</th>
              <th align="right" style="border-bottom:1px solid #e5e7eb;">Subtotal</th>
            </tr>
            </thead>
            <tbody>
              ${transaction.items.map(item => `
                <tr>
                  <td style="border-bottom:1px solid #e5e7eb;">${item.name}</td>
                  <td align="right" style="border-bottom:1px solid #e5e7eb;">${item.quantity}</td>
                  <td align="right" style="border-bottom:1px solid #e5e7eb;">${formatCurrency(item.price)}</td>
                  <td align="right" style="border-bottom:1px solid #e5e7eb;">${formatCurrency(Number(item.price || 0) * Number(item.quantity || 0))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div style="display:flex; justify-content:flex-end; margin-top:10px; gap:12px; font-size:14px; color:#374151;">
            <div style="text-align:right; min-width:160px;">
              <div style="padding-top:6px;">Grand Total: <strong>${formatCurrency(Number(transaction?.totalAmount || 0))}</strong></div>
            </div>
          </div>
        </div>
      `;
  }

  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#f6f8fb; padding:24px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px; margin:0 auto; background:#ffffff; border-radius:8px; overflow:hidden;">
      <tr>
        <td style="padding:20px 24px; border-bottom:1px solid #eee;">
          <div style="font-size:18px; font-weight:700; color:#111;">${brand}</div>
          <div style="margin-top:4px; font-size:12px; color:#6b7280;">Order #${orderNo}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 24px;">
          <p style="margin:0 0 12px 0; font-size:16px; color:#111;">Hi ${greetingName},</p>
          <p style="margin:0; color:#374151;">${lead}</p>
          ${productsTable}
        </td>
      </tr>
      <tr>
        <td style="padding:0 24px 16px 24px;">
          <div style="margin-top:8px; font-size:14px; color:#374151;">
            <strong>Status:</strong> ${title}
          </div>
          <div style="margin-top:4px; font-size:14px; color:#374151;">
            <strong>Total:</strong> ${formatCurrency(subtotal)}
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 24px; background:#f9fafb; border-top:1px solid #eee; font-size:12px; color:#6b7280;">
          Thank you for shopping with ${brand}.
        </td>
      </tr>
    </table>
    <div style="max-width:640px; margin:12px auto 0; text-align:center; font-size:11px; color:#9ca3af;">
      © ${new Date().getFullYear()} ${brand}
    </div>
  </div>`;

  // Build a plaintext version including itemized lines and totals
  let textLines = [];
  textLines.push(`${brand} - Order #${orderNo}`);
  textLines.push(`${title}`);
  textLines.push('');
  if (Array.isArray(transaction?.items) && transaction.items.length > 0) {
    textLines.push('Items:');
    transaction.items.forEach((it) => {
      const lineTotal = Number(it.price || 0) * Number(it.quantity || 0);
      textLines.push(`- ${it.name} — Qty: ${it.quantity} × ${formatCurrency(it.price)} = ${formatCurrency(lineTotal)}`);
    });
    textLines.push('');
  }
  textLines.push(`Grand Total: ${formatCurrency(subtotal)}`);
  textLines.push('');
  textLines.push(`Thank you for shopping with ${brand}.`);
  const text = textLines.join('\n');

  return { subject, html, text };
}

module.exports = { buildOrderStatusUpdate };
