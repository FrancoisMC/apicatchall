const { createHash, randomBytes, timingSafeEqual } = require('crypto');

const adminUser = process.env.ADMIN_USER || 'admin';
let adminPassword = process.env.ADMIN_PASSWORD;

if (!adminPassword) {
    adminPassword = randomBytes(12).toString('base64url');
    console.warn(`🔑 ADMIN_PASSWORD non défini. Mot de passe pour cette exécution : ${adminPassword} (utilisateur : ${adminUser})`);
}

const sha256 = (value) => createHash('sha256').update(value).digest();
const expected = sha256(`${adminUser}:${adminPassword}`);

function hasValidCredentials(req) {
    const [scheme, value] = (req.headers.authorization || '').split(' ');
    if (scheme.toLowerCase() !== 'basic' || !value) return false;
    // Comparaison à temps constant, sur des empreintes de même longueur
    return timingSafeEqual(sha256(Buffer.from(value, 'base64')), expected);
}

// Le navigateur renvoie seul les identifiants déjà saisis : un autre site
// pourrait sinon déclencher une suppression à l'insu de l'utilisateur.
function comesFromAnotherSite(req) {
    const site = req.headers['sec-fetch-site'];
    if (site) return site !== 'same-origin' && site !== 'none';

    const { origin } = req.headers;
    if (!origin) return false;
    try {
        return new URL(origin).hostname !== new URL(`http://${req.headers.host}`).hostname;
    } catch {
        return true;
    }
}

function requireAdmin(req, res, next) {
    if (!hasValidCredentials(req)) {
        res.set('WWW-Authenticate', 'Basic realm="API Catchall", charset="UTF-8"');
        return res.status(401).json({ success: false, message: 'Authentification requise' });
    }
    if (req.method !== 'GET' && comesFromAnotherSite(req)) {
        return res.status(403).json({ success: false, message: 'Requête refusée : origine différente' });
    }
    // Les pages contiennent des données captées : pas de copie en cache
    res.set('Cache-Control', 'no-store');
    next();
}

module.exports = requireAdmin;
