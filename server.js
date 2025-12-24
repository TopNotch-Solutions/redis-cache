const express = require('express');
const redis = require('redis');
const fetch = require('node-fetch');

const PORT = process.env.PORT || 3000;
const REDIS_PORT = process.env.REDIS_PORT || 6379;

const client = redis.createClient({
  url: 'redis://localhost:6379'
});
const app = express();
client.on('error', (err) => console.error('Redis Error:', err));

(async () => {
  await client.connect();
  console.log('Redis connected');
})();

function setResponse(username, repos) {
    return `<h2>${username} has ${repos} public repositories</h2>`;
}
async function getRepos(req, res, next) {
    try{
        console.log('Fetching Data...');
        const { username} = req.params;
        const response = await fetch(`https://api.github.com/users/${username}`);
        const data = await response.json();

        const repos = data.public_repos;
        await client.set(username, repos, { EX: 3600 });
        res.status(200).json(setResponse(username, repos));
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error'+err);
    }
}

// function cache(req, res, next) {
//     const { username } = req.params;
//     client.get(username, (err, data) => {
//         if (err) throw err;
//         if (data != null) {
//             console.log('Cache hit');
//            return res.status(200).json(setResponse(username, data));
//         } else {
//             console.log('Cache miss');
//             next();
//         }
//     });
// }

async function cache(req, res, next) {
    try {
        const { username } = req.params;

        const data = await client.get(username);

        if (data !== null) {
            console.log('Cache hit');
            return res.status(200).send(setResponse(username, data));
        }

        console.log('Cache miss');
        next();
    } catch (err) {
        console.error('Redis cache error:', err);
        next();
    }
}

app.get("/repos/:username",cache, getRepos);

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});