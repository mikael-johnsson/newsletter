import { describe, expect, it } from 'vitest';
import { parseRegions } from './regions.ts';

describe('parseRegions', () => {
	it('keeps known regions once each and drops anything else', () => {
		expect(parseRegions(['CaRE_1nn_cSU', 'nope', 'CaRE_1nn_cSU', 'CifL_Rzy_Mku'])).toEqual([
			'CifL_Rzy_Mku',
			'CaRE_1nn_cSU'
		]);
	});

	it('means all regions when nothing is checked', () => {
		expect(parseRegions([])).toEqual([]);
	});
});
