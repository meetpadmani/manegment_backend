import { paiseToRupees } from './numberToWords';

interface TallyVoucherItem {
    ledgerName: string;
    amount: number; // paise
    isDeemedPositive: boolean;
}

interface TallyVoucher {
    voucherType: string;
    voucherNumber: string;
    date: Date;
    partyName: string;
    items: TallyVoucherItem[];
    narration: string;
}

interface TallyStockItem {
    name: string;
    group: string;
    unit: string;
    openingBalance: number;
    openingRate: number; // paise per unit
}

/**
 * Generate Tally-compatible XML for vouchers
 */
export function generateTallyVoucherXml(vouchers: TallyVoucher[]): string {
    const voucherEntries = vouchers
        .map((v) => {
            const dateStr = formatTallyDate(v.date);
            const ledgerEntries = v.items
                .map(
                    (item) => `
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${escapeXml(item.ledgerName)}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>${item.isDeemedPositive ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>
            <AMOUNT>${item.isDeemedPositive ? -paiseToRupees(item.amount) : paiseToRupees(item.amount)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>`
                )
                .join('');

            return `
      <VOUCHER VCHTYPE="${escapeXml(v.voucherType)}" ACTION="Create">
        <DATE>${dateStr}</DATE>
        <VOUCHERTYPENAME>${escapeXml(v.voucherType)}</VOUCHERTYPENAME>
        <VOUCHERNUMBER>${escapeXml(v.voucherNumber)}</VOUCHERNUMBER>
        <PARTYLEDGERNAME>${escapeXml(v.partyName)}</PARTYLEDGERNAME>
        <NARRATION>${escapeXml(v.narration)}</NARRATION>
        ${ledgerEntries}
      </VOUCHER>`;
        })
        .join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          ${voucherEntries}
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

/**
 * Generate Tally-compatible XML for stock items
 */
export function generateTallyStockItemXml(items: TallyStockItem[]): string {
    const stockEntries = items
        .map(
            (item) => `
      <STOCKITEM NAME="${escapeXml(item.name)}" ACTION="Create">
        <NAME.LIST>
          <NAME>${escapeXml(item.name)}</NAME>
        </NAME.LIST>
        <PARENT>${escapeXml(item.group)}</PARENT>
        <BASEUNITS>${escapeXml(item.unit)}</BASEUNITS>
        <OPENINGBALANCE>${item.openingBalance} ${escapeXml(item.unit)}</OPENINGBALANCE>
        <OPENINGRATE>${paiseToRupees(item.openingRate)}/${escapeXml(item.unit)}</OPENINGRATE>
        <OPENINGVALUE>${paiseToRupees(item.openingRate * item.openingBalance)}</OPENINGVALUE>
      </STOCKITEM>`
        )
        .join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          ${stockEntries}
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

function formatTallyDate(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}${m}${d}`;
}

function escapeXml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}
