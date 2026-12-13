const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../utilities/sendEmail', () => ({ isConfigured: jest.fn(), sendEmail: jest.fn() }));

const { buildApp, connect, disconnect, clearDB } = require('./testSetup');
const { isConfigured, sendEmail } = require('../utilities/sendEmail');
const userModel = require('../models/userModel');
const ResortComment = require('../models/resortCommentModel');
const forgotRoute = require('../routes/userForgot');

const app = buildApp();
const previousEnv = { ...process.env };
const user = { username: 'testuser', email: 'test@example.com', password: 'password123' };

const signUp = (overrides = {}) => request(app).post('/user/signup').send({ ...user, ...overrides });
const logIn = (username, password) => request(app).post('/user/login').send({ username, password });
const forgot = (email) => request(app).post('/user/forgot').send({ email });
const reset = (token, password) => request(app).post('/user/reset-password').send({ token, password });
const emailedToken = () => sendEmail.mock.calls[0][0].html.match(/\/reset-password#([^"]+)"/)[1];

beforeAll(async () => {
    process.env.ACCESS_TOKEN_SECRET = 'test-secret';
    process.env.FRONTEND_URL = 'https://ski.example/';
    await connect();
    await userModel.init();
});
afterAll(async () => {
    process.env = previousEnv;
    await disconnect();
});
beforeEach(async () => {
    await clearDB();
    jest.clearAllMocks();
    isConfigured.mockReturnValue(true);
    sendEmail.mockResolvedValue();
    forgotRoute.resetCooldowns();
});

describe('PATCH /user/username', () => {
    const change = (token, username) => request(app).patch('/user/username').set('Authorization', `Bearer ${token}`).send({ username });

    test('changes the name on the account, its comments, and the token', async () => {
        const { body: account } = await signUp();
        const { body: { accessToken } } = await logIn(user.username, user.password);
        await ResortComment.create({ resortSlug: 'stowe', userId: account._id, username: user.username, body: 'Great snow' });

        const res = await change(accessToken, '  powderday  ');

        expect(res.status).toBe(200);
        expect(jwt.verify(res.body.accessToken, 'test-secret')).toMatchObject({ id: account._id, username: 'powderday', email: user.email });
        expect((await ResortComment.findOne()).username).toBe('powderday');
        expect((await logIn('powderday', user.password)).status).toBe(200);
        expect((await logIn(user.username, user.password)).status).toBe(401);
    });

    test('rejects a taken name, a short name, and a visitor who is not signed in', async () => {
        await signUp();
        await signUp({ username: 'someoneelse', email: 'other@example.com' });
        const { body: { accessToken } } = await logIn(user.username, user.password);

        expect((await change(accessToken, 'someoneelse')).status).toBe(409);
        expect((await change(accessToken, 'abc   ')).status).toBe(400);
        expect((await change('not-a-token', 'powderday')).status).toBe(401);
        expect((await logIn(user.username, user.password)).status).toBe(200);
    });
});

describe('forgotten username or password', () => {
    test('emails the username and a link that changes the password once', async () => {
        await signUp();

        expect((await forgot(' TEST@example.com ')).status).toBe(200);
        expect(sendEmail).toHaveBeenCalledTimes(1);
        expect(sendEmail.mock.calls[0][0]).toMatchObject({ to: user.email, html: expect.stringContaining('testuser') });
        expect(sendEmail.mock.calls[0][0].html).toContain('href="https://ski.example/reset-password#');

        const token = emailedToken();
        expect((await reset(token, 'short')).status).toBe(400);
        expect((await reset(token, 'new-password')).status).toBe(200);
        expect((await logIn(user.username, 'new-password')).status).toBe(200);
        expect((await logIn(user.username, user.password)).status).toBe(401);
        expect((await reset(token, 'another-password')).status).toBe(400);
    });

    test('answers the same for an unknown email, and does not email twice in a row', async () => {
        await signUp();

        const known = await forgot(user.email);
        const unknown = await forgot('nobody@example.com');
        await forgot(user.email);

        expect(unknown.status).toBe(known.status);
        expect(unknown.body).toEqual(known.body);
        expect(sendEmail).toHaveBeenCalledTimes(1);
    });

    test('rejects forged, expired, and login tokens', async () => {
        const { body: account } = await signUp();
        const { body: { accessToken } } = await logIn(user.username, user.password);
        const { password: hash } = await userModel.findById(account._id);
        const expired = jwt.sign({ id: account._id }, `test-secret${hash}`, { expiresIn: -1 });
        const unsigned = jwt.sign({ id: account._id }, '', { algorithm: 'none' });

        for (const token of ['garbage', accessToken, expired, unsigned, jwt.sign({ id: account._id }, hash)]) {
            expect((await reset(token, 'new-password')).status).toBe(400);
        }
        expect((await reset({ $ne: null }, 'new-password')).status).toBe(400);
        expect((await logIn(user.username, user.password)).status).toBe(200);
    });

    test('a reset token cannot be used to sign in', async () => {
        await signUp();
        await forgot(user.email);

        const res = await request(app).patch('/user/username').set('Authorization', `Bearer ${emailedToken()}`).send({ username: 'powderday' });

        expect(res.status).toBe(401);
    });

    test('says so when email is not set up or fails, and allows a retry', async () => {
        await signUp();
        isConfigured.mockReturnValueOnce(false);
        expect((await forgot(user.email)).status).toBe(503);

        jest.spyOn(console, 'error').mockImplementationOnce(() => {});
        sendEmail.mockRejectedValueOnce(new Error('Brevo is down'));
        expect((await forgot(user.email)).status).toBe(502);
        expect((await forgot(user.email)).status).toBe(200);
        expect(sendEmail).toHaveBeenCalledTimes(2);
    });
});
