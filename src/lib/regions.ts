// JobTech concept ids for each city's län; ads are matched at län level.
export const REGIONS = [
	{ id: 'CifL_Rzy_Mku', label: 'Stockholm' },
	{ id: 'zdoY_6u5_Krt', label: 'Göteborg' },
	{ id: 'CaRE_1nn_cSU', label: 'Malmö' },
	{ id: 'zBon_eET_fFU', label: 'Uppsala' }
];

export function parseRegions(values: FormDataEntryValue[]): string[] {
	return REGIONS.map(({ id }) => id).filter((id) => values.includes(id));
}
