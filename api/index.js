const { addonBuilder } = require("stremio-addon-sdk");
const express = require("express");
const axios = require("axios");

const builder = new addonBuilder({
    id: "org.animeptbr.stremio",
    version: "1.0.0",
    name: "Animes PT-BR",
    description: "Addon otimizado para áudio e dublagem PT-BR/PT",
    resources: ["stream"],
    types: ["series", "anime"],
    idPrefixes: ["kitsu:", "tt"]
});

// Algoritmo para priorizar dublagem em Português do Brasil
function calcularPrioridade(stream) {
    const titulo = (stream.title || "").toLowerCase();
    if (titulo.match(/pt-br|ptbr|dublado br|português br|portugues br/i)) {
        return 3;
    }
    if (titulo.match(/\bpt\b|dublado pt|português|portugues/i)) {
        return 2;
    }
    if (titulo.match(/leg|sub|legendado/i)) {
        return 1;
    }
    return 0;
}

builder.defineStreamHandler(async (args) => {
    console.log(`[+] Buscando opções para ID: ${args.id}`);

    const fontes = [
        async () => {
            return [
                {
                    title: "🔊 PT-BR | 1080p (Servidor Principal)",
                    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
                }
            ];
        }
    ];

    const resultados = await Promise.allSettled(fontes.map(fn => fn()));
    let streamsEncontrados = [];

    resultados.forEach((res) => {
        if (res.status === "fulfilled" && Array.isArray(res.value)) {
            streamsEncontrados.push(...res.value);
        }
    });

    streamsEncontrados.sort((a, b) => calcularPrioridade(b) - calcularPrioridade(a));

    return { streams: streamsEncontrados };
});

const addonInterface = builder.getInterface();
const app = express();

app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "*");
    next();
});

app.get("/manifest.json", (req, res) => {
    res.json(addonInterface.manifest);
});

app.get("/stream/:type/:id.json", async (req, res) => {
    const { type, id } = req.params;
    const cleanId = id.replace(".json", "");
    try {
        const result = await addonInterface.get("stream", type, cleanId);
        res.json(result || { streams: [] });
    } catch (error) {
        console.error("Erro na busca de streams:", error);
        res.json({ streams: [] });
    }
});

module.exports = app;
