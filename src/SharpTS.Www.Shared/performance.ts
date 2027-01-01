export type ComparisonClass = 'faster' | 'nearParity' | 'behind';

export const PRACTICAL_PARITY_TOLERANCE = 0.05;

export interface RuntimeValue {
    status: 'measured' | 'missing';
    mean?: number;
}

export function speedRatio(actual: RuntimeValue | undefined, baseline: RuntimeValue | undefined,
    higherIsBetter: boolean): number | null {
    const measured = actual?.mean;
    const reference = baseline?.mean;
    if (actual?.status !== 'measured' || baseline?.status !== 'measured' ||
        measured === undefined || reference === undefined || measured <= 0 || reference <= 0)
        return null;
    const ratio = higherIsBetter ? measured / reference : reference / measured;
    return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}

export function classifyRelativeSpeed(ratio: number,
    tolerance: number = PRACTICAL_PARITY_TOLERANCE): ComparisonClass {
    if (!Number.isFinite(ratio) || ratio <= 0) throw new Error('Relative speed must be a positive finite number.');
    if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance >= 1)
        throw new Error('Parity tolerance must be between zero and one.');
    if (ratio > 1 + tolerance) return 'faster';
    if (ratio < 1 - tolerance) return 'behind';
    return 'nearParity';
}

export function ratioPosition(ratio: number): number {
    return Math.max(0, Math.min(100, 50 + Math.log(ratio) / Math.log(2) * 12.5));
}

export function formatRatio(value: number): string {
    if (!Number.isFinite(value) || value <= 0) return '—';
    if (value < 0.01) return '<0.01×';
    const digits = value >= 10 ? 1 : 2;
    return value.toFixed(digits).replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1') + '×';
}
