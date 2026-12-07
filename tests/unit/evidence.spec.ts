import { expect, test } from '../../src/fixtures';

test('attaches API status and only the selected response fields', async ({ evidence }, testInfo) => {
  const response = {
    status: () => 200,
    json: async () => ({ id: 'record-1', metadata: 'omitted from evidence' }),
  };
  const body = await response.json();
  await evidence.apiResponse('API response', response, { id: body.id });
  await evidence.apiResponse('API status', response);

  const attachments = testInfo.attachments.map(({ name, contentType, body }) => ({
    name,
    contentType,
    data: JSON.parse(body?.toString('utf8') ?? 'null'),
  }));
  expect(attachments).toEqual([
    {
      name: 'API response',
      contentType: 'application/json',
      data: { status: 200, fields: { id: 'record-1' } },
    },
    { name: 'API status', contentType: 'application/json', data: { status: 200 } },
  ]);
});
