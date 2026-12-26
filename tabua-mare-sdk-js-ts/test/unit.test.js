const assert = require('assert');
const https = require('https');
const { EventEmitter } = require('events');

async function testClient(TabuaMareClient) {
  const originalRequest = https.request;
  const requests = [];
  const response = { data: [{ id: 'pb01' }], total: 1 };
  let status = 200;

  // Exercise the actual Node transport without contacting the public API.
  https.request = (options, callback) => {
    requests.push(options);
    const req = new EventEmitter();
    req.end = () => {
      const res = new EventEmitter();
      res.statusCode = status;
      callback(res);
      res.emit('data', JSON.stringify(response));
      res.emit('end');
    };
    return req;
  };

  try {
    const client = new TabuaMareClient();
    assert.strictEqual(client.baseUrl, 'https://tabuamare.api.br/api/v2');

    assert.deepStrictEqual(await client.getStates(), response);
    assert.strictEqual(requests[0].hostname, 'tabuamare.api.br');
    assert.strictEqual(requests[0].path, '/api/v2/states');
    assert.strictEqual(requests[0].method, 'GET');
    assert.strictEqual(requests[0].headers.Authorization, undefined);
    assert.strictEqual(requests[0].headers['X-Api-Key'], undefined);

    const authenticated = new TabuaMareClient({
      baseUrl: 'https://test.invalid:8443/api/v2',
      apiKey: 'test-key'
    });
    assert.deepStrictEqual(await authenticated.getUsage(), response);
    const usage = requests[1];
    assert.strictEqual(usage.hostname, 'test.invalid');
    assert.strictEqual(usage.port, '8443');
    assert.strictEqual(usage.path, '/api/v2/usage');
    assert.strictEqual(usage.headers.Authorization, 'Bearer test-key');
    assert.strictEqual(usage.headers['X-Api-Key'], 'test-key');

    await authenticated.getTabuaMare('pb01', 1, [1, 2], 2027);
    assert.strictEqual(requests[2].path, '/api/v2/tabua-mare/pb01/1/%5B1%2C2%5D?year=2027');
    assert.strictEqual(requests[2].headers.Authorization, 'Bearer test-key');

    status = 429;
    await assert.rejects(() => client.getStates(), error => {
      assert.strictEqual(error.message, 'HTTP Error: 429');
      assert.strictEqual(error.response.status, 429);
      return true;
    });

    const count = requests.length;
    await assert.rejects(() => client.getUsage(), /apiKey/);
    await assert.rejects(() => client.getNearestHarbor(91, -46), /Latitude/);
    await assert.rejects(() => client.getNearestHarbor(-23, 181), /Longitude/);
    await assert.rejects(() => client.getNearestHarbor('invalid', -46), /Latitude/);
    await assert.rejects(() => client.getHarbors([]), /ID/);
    await assert.rejects(() => client.getHarborsByState(''), /Estado/);
    await assert.rejects(() => client.getTabuaMare('', 1, [1]), /harborId/);
    assert.strictEqual(requests.length, count, 'Invalid input must not send HTTP requests.');
  } finally {
    https.request = originalRequest;
  }
}

(async () => {
  await testClient(require('../src/index.js').TabuaMareClient);
  await testClient(require('../src/index.min.js').TabuaMareClient);
  console.log('unit: source and CDN bundle OK (offline)');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
