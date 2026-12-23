import { findLatestEdition } from './latest-repairs';

describe('findLatestEdition', () => {
  it('elige la edición más nueva de aparatos eléctricos', () => {
    expect(
      findLatestEdition([
        '/README.md',
        '/OpenRepairData_v0.3_aggregate_202607_eee.csv',
        '/OpenRepairData_v0.4_aggregate_202701_eee.csv',
        '/OpenRepairData_v0.4_aggregate_202707_non-eee.csv',
        '/OpenRepairData_v0.3_Product_Categories_eee.csv',
      ]),
    ).toEqual({
      file: 'OpenRepairData_v0.4_aggregate_202701_eee.csv',
      month: '2027-01',
    });
  });

  it('si cambian los nombres no inventa', () => {
    expect(findLatestEdition(['/datos.csv'])).toBeUndefined();
  });
});
