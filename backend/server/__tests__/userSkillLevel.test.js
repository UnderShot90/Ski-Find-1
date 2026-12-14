const request = require('supertest');
const { buildApp, connect, disconnect, clearDB } = require('./testSetup');

const app = buildApp();
const previousSecret = process.env.ACCESS_TOKEN_SECRET;
const user = { username: 'testuser', email: 'test@example.com', password: 'password123' };
let token;

const logIn = async () => (await request(app).post('/user/login').send(user)).body.accessToken;
const load = (bearer = token) => request(app).get('/user/skill-level').set('Authorization', `Bearer ${bearer}`);
const save = (skillLevel, bearer = token) => request(app)
    .put('/user/skill-level').set('Authorization', `Bearer ${bearer}`).send({ skillLevel });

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
    await request(app).post('/user/signup').send(user);
    token = await logIn();
});

test('keeps the level on the account, and tells cleared apart from never picked', async () => {
    expect((await load()).body).toEqual({ skillLevel: null });

    expect((await save('advanced')).status).toBe(200);
    expect((await load(await logIn())).body).toEqual({ skillLevel: 'advanced' });

    expect((await save('')).status).toBe(200);
    expect((await load()).body).toEqual({ skillLevel: '' });
});

test('rejects an unknown level and a visitor who is not signed in', async () => {
    await save('expert');
    for (const level of ['pro', undefined, { $ne: '' }]) expect((await save(level)).status).toBe(400);
    expect((await save('beginner', 'bad-token')).status).toBe(401);
    expect((await load('bad-token')).status).toBe(401);
    expect((await load()).body).toEqual({ skillLevel: 'expert' });
});
