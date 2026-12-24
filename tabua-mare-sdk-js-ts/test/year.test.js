const assert = require('assert');

async function testYear(TabuaMareClient) {
  const client = new TabuaMareClient({ baseUrl: 'https://test.invalid/api/v2' });
  let url;
  client.http.get = async (requestUrl) => {
    url = new URL(requestUrl);
    return { data: [], total: 0 };
  };

  const coord = '[-7.115090,-34.864000]';
  const cases = [
    ['getHarborsByState', ['PB'], '/harbor_names/pb'],
    ['getHarbors', [['pb01', 'pe01']], '/harbors/[pb01,pe01]'],
    ['getTabuaMare', ['pb01', 1, [1, 2]], '/tabua-mare/pb01/1/[1,2]'],
    ['getTabuaMareRange', ['pb01', 1, 1, 7], '/tabua-mare/pb01/1/[1-7]'],
    ['getTabuaMareMonth', ['pb01', 1], '/tabua-mare/pb01/1/[1-31]'],
    ['getNearestHarborByState', ['PB', -7.11509, -34.864], '/nearested-harbor/pb/' + coord],
    ['getNearestHarbor', [-7.11509, -34.864], '/nearest-harbor-independent-state/' + coord],
    ['getGeoTabuaMare', [-7.11509, -34.864, 'PB', 1, [1]], '/geo-tabua-mare/' + coord + '/pb/1/[1]']
  ];

  for (const [method, args, path] of cases) {
    await client[method](...args);
    assert.strictEqual(decodeURIComponent(url.pathname), '/api/v2' + path);
    assert.strictEqual(url.search, '');
    await client[method](...args, 2025);
    assert.strictEqual(decodeURIComponent(url.pathname), '/api/v2' + path);
    assert.strictEqual(url.search, '?year=2025');
  }

  await assert.rejects(() => client.getHarbors('pb01', 2023), /year/);
  await assert.rejects(() => client.getHarbors('pb01', 2025.5), /year/);
}

Promise.all([
  testYear(require('../src/index.js').TabuaMareClient),
  testYear(require('../src/index.min.js').TabuaMareClient)
]).then(() => console.log('year: código-fonte e bundle CDN OK')).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
