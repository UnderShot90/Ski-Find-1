const request = require('supertest');
const { buildApp, connect, disconnect, clearDB } = require('./testSetup');

const app = buildApp();
const previousSecret = process.env.ACCESS_TOKEN_SECRET;
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
let account;
let token;

const upload = (body, type = 'image/jpeg', bearer = token) => request(app)
    .put('/user/avatar').set('Authorization', `Bearer ${bearer}`).set('Content-Type', type).send(body);
const view = (id = account._id) => request(app).get(`/user/${id}/avatar`);

beforeAll(async () => {
    process.env.ACCESS_TOKEN_SECRET = 'test-secret';
    await connect();
});
afterAll(async () => {
    if (previousSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
    else process.env.ACCESS_TOKEN_SECRET = previousSecret;
    await disconnect();
});
beforeEach(async () => {
    await clearDB();
    const user = { username: 'testuser', email: 'test@example.com', password: 'password123' };
    account = (await request(app).post('/user/signup').send(user)).body;
    token = (await request(app).post('/user/login').send(user)).body.accessToken;
});

test('uploads, replaces, and removes a photo that anyone can view', async () => {
    expect((await view()).status).toBe(404);

    expect((await upload(JPEG)).status).toBe(204);
    const first = await view();
    expect(first.status).toBe(200);
    expect(first.headers['content-type']).toBe('image/jpeg');
    expect(first.body).toEqual(JPEG);

    const replacement = Buffer.concat([JPEG, Buffer.from([9])]);
    expect((await upload(replacement)).status).toBe(204);
    expect((await view()).body).toEqual(replacement);

    expect((await request(app).delete('/user/avatar').set('Authorization', `Bearer ${token}`)).status).toBe(204);
    expect((await view()).status).toBe(404);
});

test('rejects files that are not JPEGs, oversized photos, and visitors who are not signed in', async () => {
    expect((await upload('<script>alert(1)</script>')).status).toBe(400);
    expect((await upload(JPEG, 'image/svg+xml')).status).toBe(400);
    expect((await upload(Buffer.concat([JPEG, Buffer.alloc(101 * 1024)]))).status).toBe(413);
    expect((await upload(JPEG, 'image/jpeg', 'not-a-token')).status).toBe(401);
    expect((await view()).status).toBe(404);
    expect((await view('not-an-id')).status).toBe(404);
});
