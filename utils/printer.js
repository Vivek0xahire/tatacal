import * as Print from 'expo-print';

/**
 * Premium 58mm Thermal Receipt Generator
 * Optimized for 58mm (384 dots) thermal printers
 * Print width: ~48mm (after margins)
 * Monospace-style layout for perfect alignment
 */
export const printThermalReceipt = async (billObj, shopUpiId = '') => {
  const {
    clientName,
    items,
    totalQuantity,
    totalAmount,
    discount,
    date,
    mobileNumber,
    mobile, // from payment modal
  } = billObj;

  const customerMobile = mobileNumber || mobile || '';

  const billDate = new Date(date || new Date());
  const formattedDate = billDate.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const formattedTime = billDate.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  // Bill number: TM-YYYYMMDD-HHMM
  const billNo = `TM${String(billDate.getDate()).padStart(2, '0')}${String(billDate.getMonth() + 1).padStart(2, '0')}-${String(billDate.getHours()).padStart(2, '0')}${String(billDate.getMinutes()).padStart(2, '0')}`;

  const subTotal = totalAmount + (discount || 0);
  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
  const hasDiscount = discount && discount > 0;

  // ─── Build Items Rows ───
  let itemsHtml = '';
  items.forEach((item, index) => {
    const qty = `${parseFloat(item.quantity) % 1 === 0 ? parseInt(item.quantity) : parseFloat(item.quantity).toFixed(2)}`;
    const unit = (item.unit || 'm').toLowerCase();
    const rate = `${parseFloat(item.price)}`;
    const amt = `${item.amount.toFixed(0)}`;
    const cat = item.name ? ` <div style="font-size: 8px; color: #555;">[${item.name}]</div>` : '';

    itemsHtml += `
      <tr>
        <td class="td-item">${qty} ${unit}${cat}</td>
        <td class="td-rate">×${rate}</td>
        <td class="td-amt">${amt}</td>
      </tr>`;
  });

  // ─── UPI QR Code ───
  const upiSection = shopUpiId
    ? `
    <div class="qr-section">
      <div class="dashed-line"></div>
      <p class="qr-label">SCAN TO PAY</p>
      <img class="qr-img" src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
        `upi://pay?pa=${shopUpiId}&pn=Tata Matching Center&am=${totalAmount}&cu=INR`
      )}" />
      <p class="qr-amount">₹${totalAmount.toFixed(0)}</p>
      <p class="qr-upi">${shopUpiId}</p>
    </div>`
    : '';

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
        <style>
          @page {
            margin: 0;
            size: 58mm auto;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }
          body {
            font-family: 'Courier New', Courier, monospace;
            font-size: 12px;
            color: #000;
            width: 48mm;
            padding: 2mm 1mm;
            line-height: 1.3;
            -webkit-print-color-adjust: exact;
          }

          /* ── Dashed Lines ── */
          .dashed-line {
            border-top: 1px dashed #000;
            margin: 4px 0;
          }
          .double-line {
            border-top: 1px solid #000;
            border-bottom: 1px solid #000;
            height: 4px;
            margin: 4px 0;
          }
          .thick-line {
            border-top: 2px solid #000;
            margin: 3px 0;
          }

          /* ── Header ── */
          .header {
            text-align: center;
            padding-bottom: 3px;
          }
          .shop-name {
            font-size: 16px;
            font-weight: 900;
            letter-spacing: 1px;
            margin-bottom: 1px;
          }
          .shop-sub {
            font-size: 9px;
            letter-spacing: 1px;
            margin-bottom: 1px;
          }
          .shop-phone {
            font-size: 9px;
          }

          /* ── Bill Meta ── */
          .meta-row {
            display: flex;
            justify-content: space-between;
            font-size: 10px;
            padding: 2px 0;
          }
          .meta-label {
            font-weight: 400;
          }
          .meta-value {
            font-weight: 700;
          }

          /* ── Items Table ── */
          .items-table {
            width: 100%;
            border-collapse: collapse;
          }
          .items-table thead th {
            font-size: 10px;
            font-weight: 900;
            text-align: left;
            padding: 3px 0;
            border-bottom: 1px solid #000;
            border-top: 1px solid #000;
          }
          .items-table thead th:last-child {
            text-align: right;
          }
          .items-table thead th:nth-child(2) {
            text-align: center;
          }
          .td-item {
            font-size: 11px;
            padding: 3px 0;
            border-bottom: 1px dotted #aaa;
            width: 40%;
          }
          .td-rate {
            font-size: 11px;
            padding: 3px 0;
            border-bottom: 1px dotted #aaa;
            text-align: center;
            width: 30%;
          }
          .td-amt {
            font-size: 11px;
            padding: 3px 0;
            border-bottom: 1px dotted #aaa;
            text-align: right;
            font-weight: 700;
            width: 30%;
          }

          /* ── Summary / Totals ── */
          .summary-row {
            display: flex;
            justify-content: space-between;
            font-size: 11px;
            padding: 2px 0;
          }
          .summary-row .label {
            font-weight: 400;
          }
          .summary-row .value {
            font-weight: 700;
          }
          .discount-row {
            color: #000;
          }
          .discount-row .value {
            font-weight: 700;
          }

          /* ── Grand Total ── */
          .grand-total {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 16px;
            font-weight: 900;
            padding: 5px 0;
            border-top: 2px solid #000;
            border-bottom: 2px solid #000;
            margin: 3px 0;
          }

          /* ── Savings ── */
          .savings {
            text-align: center;
            padding: 3px 0;
            font-size: 10px;
            font-weight: 700;
            border: 1px dashed #000;
            margin: 3px 0;
          }

          /* ── QR Section ── */
          .qr-section {
            text-align: center;
            padding: 4px 0;
          }
          .qr-label {
            font-size: 9px;
            letter-spacing: 2px;
            margin: 4px 0 3px;
            font-weight: 700;
          }
          .qr-img {
            width: 80px;
            height: 80px;
            display: block;
            margin: 0 auto;
          }
          .qr-amount {
            font-size: 12px;
            font-weight: 900;
            margin-top: 2px;
          }
          .qr-upi {
            font-size: 8px;
            color: #444;
            margin-top: 1px;
          }

          /* ── Footer ── */
          .footer {
            text-align: center;
            padding-top: 3px;
          }
          .thank-you {
            font-size: 12px;
            font-weight: 900;
            letter-spacing: 1px;
            margin: 4px 0 2px;
          }
          .footer-note {
            font-size: 8px;
            color: #333;
            margin-bottom: 2px;
          }
          .promo-box {
            border: 1px dashed #000;
            padding: 3px;
            margin: 4px 0;
            font-size: 8px;
            line-height: 1.4;
          }
          .promo-title {
            font-weight: 900;
            font-size: 9px;
            margin-bottom: 1px;
          }
          .powered {
            font-size: 7px;
            color: #999;
            margin-top: 4px;
          }
        </style>
      </head>
      <body>
        <!-- ═══════ HEADER ═══════ -->
        <div class="header">
          <div class="shop-name">TATA MATCHING</div>
          <div class="shop-sub">PREMIUM FABRIC HOUSE</div>
          <div class="shop-sub">Retail & Wholesale</div>
          <div class="shop-phone">📞 9313361388 | 9898399814</div>
        </div>

        <div class="double-line"></div>

        <!-- ═══════ BILL INFO ═══════ -->
        <div class="meta-row">
          <span><span class="meta-label">Bill: </span><span class="meta-value">${billNo}</span></span>
          <span><span class="meta-label">Date: </span><span class="meta-value">${formattedDate}</span></span>
        </div>
        <div class="meta-row">
          <span><span class="meta-label">To: </span><span class="meta-value">${clientName || 'Cash Sale'}</span></span>
          <span><span class="meta-value">${formattedTime}</span></span>
        </div>
        ${
          customerMobile
            ? `<div class="meta-row"><span><span class="meta-label">Mob: </span><span class="meta-value">${customerMobile}</span></span></div>`
            : ''
        }

        <!-- ═══════ ITEMS TABLE ═══════ -->
        <table class="items-table">
          <thead>
            <tr>
              <th>Qty</th>
              <th>Rate</th>
              <th style="text-align:right;">Amt</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <!-- ═══════ SUBTOTAL ═══════ -->
        <div class="dashed-line"></div>
        <div class="summary-row">
          <span class="label">Items: ${items.length} | Qty: ${totalQty % 1 === 0 ? totalQty : totalQty.toFixed(2)}</span>
          <span class="value">₹${subTotal.toFixed(0)}</span>
        </div>

        ${
          hasDiscount
            ? `
        <div class="summary-row discount-row">
          <span class="label">Discount</span>
          <span class="value">- ₹${discount.toFixed(0)}</span>
        </div>`
            : ''
        }

        <!-- ═══════ GRAND TOTAL ═══════ -->
        <div class="grand-total">
          <span>TOTAL</span>
          <span>₹ ${totalAmount.toFixed(0)}</span>
        </div>

        ${
          hasDiscount
            ? `<div class="savings">★ You saved ₹${discount.toFixed(0)}! ★</div>`
            : ''
        }

        <!-- ═══════ UPI QR ═══════ -->
        ${upiSection}

        <!-- ═══════ FOOTER ═══════ -->
        <div class="footer">
          <div class="dashed-line"></div>
          <div class="thank-you">★ THANK YOU ★</div>
          <p class="footer-note">Visit Again!</p>
          <p class="footer-note">Goods once sold will not be returned</p>

          <div class="promo-box">
            <p class="promo-title">હોલસેલ માં મળશે:</p>
            <p>ચણિયા, સાડી, કાપડ, ગાઉન, ચણિયા ચોળી,</p>
            <p>અસ્તર, ફોલ, દોરો - બધું જ મળી જશે</p>
          </div>

          <p class="powered">Powered by TataCal</p>
        </div>

        <div style="height:8px;"></div>
      </body>
    </html>
  `;

  try {
    await Print.printAsync({ html, width: 226 }); // 226pts ≈ 58mm
    return true;
  } catch (error) {
    console.error('Print Error:', error);
    return false;
  }
};
