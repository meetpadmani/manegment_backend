const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
];

const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety',
];

function convertBelowHundred(n: number): string {
    if (n < 20) return ones[n];
    return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + ones[n % 10] : '');
}

function convertBelowThousand(n: number): string {
    if (n < 100) return convertBelowHundred(n);
    return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' and ' + convertBelowHundred(n % 100) : '');
}

/**
 * Convert a number (in paise) to words in Indian numbering system.
 * e.g., 1234567 paise = "Twelve Thousand Three Hundred and Forty Five Rupees and Sixty Seven Paise"
 */
export function numberToWordsIndian(paise: number): string {
    if (paise === 0) return 'Zero Rupees';

    const rupees = Math.floor(paise / 100);
    const paiseRemainder = paise % 100;

    let result = '';

    if (rupees > 0) {
        result = convertRupeesToWords(rupees) + ' Rupees';
    }

    if (paiseRemainder > 0) {
        if (result) result += ' and ';
        result += convertBelowHundred(paiseRemainder) + ' Paise';
    }

    return result + ' Only';
}

function convertRupeesToWords(n: number): string {
    if (n === 0) return '';
    if (n < 0) return 'Negative ' + convertRupeesToWords(-n);

    let result = '';

    // Crores (10,000,000+)
    if (n >= 10000000) {
        result += convertRupeesToWords(Math.floor(n / 10000000)) + ' Crore';
        n %= 10000000;
        if (n > 0) result += ' ';
    }

    // Lakhs (100,000+)
    if (n >= 100000) {
        result += convertBelowHundred(Math.floor(n / 100000)) + ' Lakh';
        n %= 100000;
        if (n > 0) result += ' ';
    }

    // Thousands (1,000+)
    if (n >= 1000) {
        result += convertBelowHundred(Math.floor(n / 1000)) + ' Thousand';
        n %= 1000;
        if (n > 0) result += ' ';
    }

    if (n > 0) {
        result += convertBelowThousand(n);
    }

    return result;
}

/**
 * Format paise to rupees string with ₹ symbol
 */
export function formatCurrency(paise: number): string {
    const rupees = paise / 100;
    return '₹' + rupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Convert rupees display to paise storage
 */
export function rupeesToPaise(rupees: number): number {
    return Math.round(rupees * 100);
}

/**
 * Convert paise storage to rupees display
 */
export function paiseToRupees(paise: number): number {
    return paise / 100;
}
