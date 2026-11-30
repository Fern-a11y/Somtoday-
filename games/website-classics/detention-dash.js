/**
         * ONTSNAPPING UIT HET HUISWERKLOKAAL — 2.5D ACTIE-PLATFORMER
         * Met meerdere achtervolgende docenten, een grote snelle Conciërge,
         * 11 willekeurige level-chunks, look-ahead camera met zoom en zachte retro audio.
         */

        // ==========================================
        // 1. WEB AUDIO API SYNTHESIZER (ZACHTE RETRO GELUIDEN)
        // ==========================================
        class SoundFX {
            constructor() {
                this.ctx = null;
                this.muted = false;
            }

            init() {
                if (!this.ctx) {
                    const AudioContext = window.AudioContext || window.webkitAudioContext;
                    this.ctx = new AudioContext();
                }
                if (this.ctx.state === 'suspended') {
                    this.ctx.resume();
                }
            }

            toggleMute() {
                this.muted = !this.muted;
                return this.muted;
            }

            playJump(isDouble = false) {
                if (this.muted || !this.ctx) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(isDouble ? 390 : 250, now);
                osc.frequency.exponentialRampToValueAtTime(isDouble ? 750 : 520, now + 0.14);
                gain.gain.setValueAtTime(0.14, now);
                gain.gain.exponentialRampToValueAtTime(0.005, now + 0.14);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.15);
            }

            playBounce() {
                if (this.muted || !this.ctx) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(220, now);
                osc.frequency.exponentialRampToValueAtTime(840, now + 0.22);
                gain.gain.setValueAtTime(0.18, now);
                gain.gain.exponentialRampToValueAtTime(0.005, now + 0.22);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.23);
            }

            playDash() {
                if (this.muted || !this.ctx) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(480, now);
                osc.frequency.exponentialRampToValueAtTime(160, now + 0.16);
                gain.gain.setValueAtTime(0.14, now);
                gain.gain.exponentialRampToValueAtTime(0.005, now + 0.16);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.17);
            }

            playCoin() {
                if (this.muted || !this.ctx) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(987.77, now);
                osc.frequency.setValueAtTime(1318.51, now + 0.055);
                gain.gain.setValueAtTime(0.13, now);
                gain.gain.exponentialRampToValueAtTime(0.005, now + 0.2);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.21);
            }

            playStomp() {
                if (this.muted || !this.ctx) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(280, now);
                osc.frequency.exponentialRampToValueAtTime(620, now + 0.16);
                gain.gain.setValueAtTime(0.18, now);
                gain.gain.exponentialRampToValueAtTime(0.005, now + 0.16);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.17);
            }

            playBuy() {
                if (this.muted || !this.ctx) return;
                const now = this.ctx.currentTime;
                [523.25, 659.25, 783.99, 1046.50].forEach((f, i) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(f, now + i * 0.05);
                    gain.gain.setValueAtTime(0.13, now + i * 0.05);
                    gain.gain.exponentialRampToValueAtTime(0.005, now + i * 0.05 + 0.15);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + i * 0.05);
                    osc.stop(now + i * 0.05 + 0.16);
                });
            }

            playHit() {
                if (this.muted || !this.ctx) return;
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(175, now);
                osc.frequency.exponentialRampToValueAtTime(75, now + 0.16);
                gain.gain.setValueAtTime(0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.005, now + 0.16);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.17);
            }

            playAlert(isJanitor = false) {
                if (this.muted || !this.ctx) return;
                const now = this.ctx.currentTime;
                const freqs = isJanitor ? [165, 130.81, 196] : [330, 440];
                freqs.forEach((f, i) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(f, now + i * 0.09);
                    gain.gain.setValueAtTime(0.16, now + i * 0.09);
                    gain.gain.exponentialRampToValueAtTime(0.005, now + i * 0.09 + 0.22);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + i * 0.09);
                    osc.stop(now + i * 0.09 + 0.23);
                });
            }

            playPowerup() {
                if (this.muted || !this.ctx) return;
                const now = this.ctx.currentTime;
                [440, 554.37, 659.25, 880].forEach((freq, i) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, now + i * 0.055);
                    gain.gain.setValueAtTime(0.13, now + i * 0.055);
                    gain.gain.exponentialRampToValueAtTime(0.005, now + i * 0.055 + 0.16);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now + i * 0.055);
                    osc.stop(now + i * 0.055 + 0.17);
                });
            }

            playDeathSound() {
                if (this.muted || !this.ctx) return;
                const now = this.ctx.currentTime;

                const filter = this.ctx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(660, now);
                filter.connect(this.ctx.destination);

                const notes = [
                    { freq: 329.63, time: 0.00, dur: 0.12, type: 'triangle', vol: 0.13 },
                    { freq: 293.66, time: 0.11, dur: 0.12, type: 'triangle', vol: 0.13 },
                    { freq: 261.63, time: 0.22, dur: 0.14, type: 'triangle', vol: 0.12 },
                    { freq: 130.81, time: 0.34, dur: 0.26, type: 'sine',     vol: 0.16 }
                ];

                notes.forEach((n) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = n.type;
                    osc.frequency.setValueAtTime(n.freq, now + n.time);
                    if (n.type === 'sine') {
                        osc.frequency.exponentialRampToValueAtTime(75, now + n.time + n.dur);
                    }

                    gain.gain.setValueAtTime(0.001, now + n.time);
                    gain.gain.linearRampToValueAtTime(n.vol, now + n.time + 0.015);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + n.time + n.dur);

                    osc.connect(gain);
                    gain.connect(filter);
                    osc.start(now + n.time);
                    osc.stop(now + n.time + n.dur + 0.02);
                });
            }
        }

        const sfx = new SoundFX();

        // ==========================================
        // 2. DATA: OUTFITS, UPGRADES & STRAFFEN
        // ==========================================
        const OUTFITS = [
            {
                id: 'student',
                name: 'Standaard Leerling',
                desc: 'Klassieke hoodie & rugzak.',
                price: 0,
                icon: '🎒',
                hoodie: '#3b82f6',
                hoodieDark: '#1d4ed8',
                pants: '#1e293b',
                bag: '#f97316',
                hat: 'none',
                trail: 'rgba(148, 163, 184, 0.45)'
            },
            {
                id: 'skater',
                name: 'Skater Boy',
                desc: 'Achterstevoren pet, zonnebril & kickflip-spoor.',
                price: 50,
                icon: '🛹',
                hoodie: '#ef4444',
                hoodieDark: '#b91c1c',
                pants: '#334155',
                bag: '#fbbf24',
                hat: 'cap',
                trail: 'rgba(251, 191, 36, 0.65)'
            },
            {
                id: 'ninja',
                name: 'Schaduw Ninja',
                desc: 'Hoofdband, zwart pak & rookspoor.',
                price: 120,
                icon: '🥷',
                hoodie: '#1e293b',
                hoodieDark: '#0f172a',
                pants: '#090d16',
                bag: '#dc2626',
                hat: 'ninja',
                trail: 'rgba(71, 85, 105, 0.7)'
            },
            {
                id: 'hacker',
                name: 'Cyber Hacker',
                desc: 'Neon vizier, matrix-groen & pixelspoor.',
                price: 250,
                icon: '🕶️',
                hoodie: '#10b981',
                hoodieDark: '#047857',
                pants: '#064e3b',
                bag: '#38bdf8',
                hat: 'visor',
                trail: 'rgba(16, 185, 129, 0.75)'
            },
            {
                id: 'athlete',
                name: 'Sportkampioen',
                desc: 'Varsity jack, zweetband & vurig spoor.',
                price: 400,
                icon: '🏆',
                hoodie: '#f59e0b',
                hoodieDark: '#b45309',
                pants: '#1e3a8a',
                bag: '#ffffff',
                hat: 'sweatband',
                trail: 'rgba(249, 115, 22, 0.8)'
            },
            {
                id: 'vip',
                name: 'Gouden VIP',
                desc: 'Koninklijke kroon, gouden pak & glitters!',
                price: 750,
                icon: '👑',
                hoodie: '#eab308',
                hoodieDark: '#a16207',
                pants: '#78350f',
                bag: '#fef08a',
                hat: 'crown',
                trail: 'rgba(253, 224, 71, 0.9)'
            }
        ];

        const EXPANSION_OUTFITS = [
            { id: 'raincoat', name: 'Regenjas Renner', desc: 'Neongele regenjas en plensbui-spoor.', price: 180, icon: '🌧️', hoodie: '#facc15', hoodieDark: '#ca8a04', pants: '#1e3a8a', bag: '#38bdf8', hat: 'beanie', trail: 'rgba(56,189,248,.72)' },
            { id: 'labcoat', name: 'Proefjes Professor', desc: 'Witte labjas met chemische bubbels.', price: 260, icon: '🧪', hoodie: '#e2e8f0', hoodieDark: '#94a3b8', pants: '#334155', bag: '#22c55e', hat: 'goggles', trail: 'rgba(34,197,94,.72)' },
            { id: 'wizard', name: 'Toverklas Tovenaar', desc: 'Paarse mantel en sterrenstof.', price: 340, icon: '🪄', hoodie: '#7c3aed', hoodieDark: '#4c1d95', pants: '#1e1b4b', bag: '#facc15', hat: 'wizard', trail: 'rgba(192,132,252,.8)' },
            { id: 'robot', name: 'Robot Leerling', desc: 'Metalen pak en elektrisch spoor.', price: 430, icon: '🤖', hoodie: '#64748b', hoodieDark: '#334155', pants: '#0f172a', bag: '#22d3ee', hat: 'antenna', trail: 'rgba(34,211,238,.8)' },
            { id: 'football', name: 'Schoolkampioen', desc: 'Teamshirt, helm en kampioensvonkjes.', price: 520, icon: '🏈', hoodie: '#16a34a', hoodieDark: '#166534', pants: '#f8fafc', bag: '#dc2626', hat: 'helmet', trail: 'rgba(74,222,128,.8)' },
            { id: 'astronaut', name: 'Ruimtevaarder', desc: 'Ruimtepak klaar voor de zwaartekrachtles.', price: 680, icon: '🧑‍🚀', hoodie: '#e5e7eb', hoodieDark: '#9ca3af', pants: '#1e3a8a', bag: '#f97316', hat: 'helmet', trail: 'rgba(147,197,253,.85)' },
            { id: 'ghost', name: 'Spook van lokaal 13', desc: 'Fluisterstil met een mintgroen schaduwspoor.', price: 820, icon: '👻', hoodie: '#a7f3d0', hoodieDark: '#34d399', pants: '#064e3b', bag: '#e0f2fe', hat: 'halo', trail: 'rgba(167,243,208,.8)' },
            { id: 'principal', name: 'Mini-Rector', desc: 'Piepkleine rector, veel te grote ambities.', price: 1000, icon: '🎓', hoodie: '#1d4ed8', hoodieDark: '#1e3a8a', pants: '#111827', bag: '#fbbf24', hat: 'mortarboard', trail: 'rgba(250,204,21,.85)' }
        ];

        const PACK_SKINS = [
            {
                        "id": "pack_neon_chalk",
                        "name": "Neon Krijtmeester",
                        "desc": "Fluorjas met een lichtgevend krijtspoor.",
                        "icon": "🖍️",
                        "hoodie": "#ec4899",
                        "hoodieDark": "#9d174d",
                        "pants": "#312e81",
                        "bag": "#22d3ee",
                        "hat": "headphones",
                        "trail": "rgba(244,114,182,.8)",
                        "rarity": "common",
                        "price": 180
            },
            {
                        "id": "pack_frost_runner",
                        "name": "Poolwachter",
                        "desc": "IJsblauwe parka met kristalglans.",
                        "icon": "🧊",
                        "hoodie": "#67e8f9",
                        "hoodieDark": "#0e7490",
                        "pants": "#e2e8f0",
                        "bag": "#38bdf8",
                        "hat": "beanie",
                        "trail": "rgba(165,243,252,.8)",
                        "rarity": "common",
                        "price": 180
            },
            {
                        "id": "pack_fox_scout",
                        "name": "Vos van de Vrije Uren",
                        "desc": "Oranje scoutpak met pluizige vossenoren.",
                        "icon": "🦊",
                        "hoodie": "#f97316",
                        "hoodieDark": "#9a3412",
                        "pants": "#7c2d12",
                        "bag": "#facc15",
                        "hat": "fox",
                        "trail": "rgba(251,146,60,.8)",
                        "rarity": "common",
                        "price": 180
            },
            {
                        "id": "pack_tea_time",
                        "name": "Theepauze",
                        "desc": "Mintgroene look voor de rustigste sprint.",
                        "icon": "🍵",
                        "hoodie": "#6ee7b7",
                        "hoodieDark": "#047857",
                        "pants": "#064e3b",
                        "bag": "#fef3c7",
                        "hat": "beret",
                        "trail": "rgba(52,211,153,.8)",
                        "rarity": "common",
                        "price": 180
            },
            {
                        "id": "pack_star_student",
                        "name": "Sterrenleerling",
                        "desc": "Nachtblauw uniform vol kleine sterren.",
                        "icon": "🌟",
                        "hoodie": "#1d4ed8",
                        "hoodieDark": "#1e3a8a",
                        "pants": "#0f172a",
                        "bag": "#fbbf24",
                        "hat": "halo",
                        "trail": "rgba(96,165,250,.8)",
                        "rarity": "common",
                        "price": 180
            },
            {
                        "id": "pack_sunshine",
                        "name": "Zonnestraal",
                        "desc": "Goudgeel pak dat zelfs de gang oplicht.",
                        "icon": "🌞",
                        "hoodie": "#facc15",
                        "hoodieDark": "#ca8a04",
                        "pants": "#ea580c",
                        "bag": "#fb7185",
                        "hat": "flower",
                        "trail": "rgba(253,224,71,.8)",
                        "rarity": "common",
                        "price": 180
            },
            {
                        "id": "pack_moss_goblin",
                        "name": "Mosmonster",
                        "desc": "Groene boslook met grappige blaadjesoren.",
                        "icon": "🌿",
                        "hoodie": "#4d7c0f",
                        "hoodieDark": "#365314",
                        "pants": "#14532d",
                        "bag": "#a3e635",
                        "hat": "cat",
                        "trail": "rgba(132,204,22,.8)",
                        "rarity": "common",
                        "price": 180
            },
            {
                        "id": "pack_pink_comet",
                        "name": "Roze Komeet",
                        "desc": "Fuchsia jas met een komeetstaart.",
                        "icon": "☄️",
                        "hoodie": "#e879f9",
                        "hoodieDark": "#86198f",
                        "pants": "#581c87",
                        "bag": "#f0abfc",
                        "hat": "sunglasses",
                        "trail": "rgba(232,121,249,.8)",
                        "rarity": "common",
                        "price": 180
            },
            {
                        "id": "pack_cobalt_captain",
                        "name": "Kobalt-kapitein",
                        "desc": "Maritiem schooluniform met stoere pet.",
                        "icon": "⚓",
                        "hoodie": "#2563eb",
                        "hoodieDark": "#1e40af",
                        "pants": "#172554",
                        "bag": "#ef4444",
                        "hat": "cap",
                        "trail": "rgba(56,189,248,.8)",
                        "rarity": "common",
                        "price": 180
            },
            {
                        "id": "pack_cocoa_cookie",
                        "name": "Cacao Koekje",
                        "desc": "Warme chocoladetinten en een koekjesbaret.",
                        "icon": "🍪",
                        "hoodie": "#a16207",
                        "hoodieDark": "#713f12",
                        "pants": "#451a03",
                        "bag": "#fcd34d",
                        "hat": "beret",
                        "trail": "rgba(217,119,6,.8)",
                        "rarity": "common",
                        "price": 180
            },
            {
                        "id": "pack_lava_lizard",
                        "name": "Lavahagedis",
                        "desc": "Vulkanisch pak met vurige hoorns.",
                        "icon": "🦎",
                        "hoodie": "#dc2626",
                        "hoodieDark": "#7f1d1d",
                        "pants": "#292524",
                        "bag": "#fb923c",
                        "hat": "devil",
                        "trail": "rgba(239,68,68,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_rainbow_racer",
                        "name": "Regenboogracer",
                        "desc": "Kleurenjas en een bliksemsnelle sportbril.",
                        "icon": "🌈",
                        "hoodie": "#db2777",
                        "hoodieDark": "#86198f",
                        "pants": "#312e81",
                        "bag": "#22d3ee",
                        "hat": "sunglasses",
                        "trail": "rgba(240,171,252,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_bubble_tea",
                        "name": "Bubbelthee",
                        "desc": "Pastelpak met twee glanzende knotjes.",
                        "icon": "🧋",
                        "hoodie": "#f9a8d4",
                        "hoodieDark": "#be185d",
                        "pants": "#7c3aed",
                        "bag": "#a7f3d0",
                        "hat": "bun",
                        "trail": "rgba(249,168,212,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_cyber_owl",
                        "name": "Cyberuil",
                        "desc": "Tech-outfit met lichtgevende uilenogen.",
                        "icon": "🦉",
                        "hoodie": "#334155",
                        "hoodieDark": "#0f172a",
                        "pants": "#1e293b",
                        "bag": "#22d3ee",
                        "hat": "owl",
                        "trail": "rgba(34,211,238,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_pirate_principal",
                        "name": "Gangpiraat",
                        "desc": "Gestreepte jas en een brutale piratenhoed.",
                        "icon": "🏴‍☠️",
                        "hoodie": "#b91c1c",
                        "hoodieDark": "#7f1d1d",
                        "pants": "#111827",
                        "bag": "#facc15",
                        "hat": "pirate",
                        "trail": "rgba(239,68,68,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_berry_blossom",
                        "name": "Bessenbloesem",
                        "desc": "Bloemenjas met zachte lentekleuren.",
                        "icon": "🌸",
                        "hoodie": "#f472b6",
                        "hoodieDark": "#be185d",
                        "pants": "#831843",
                        "bag": "#fda4af",
                        "hat": "flower",
                        "trail": "rgba(251,113,133,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_golden_goalie",
                        "name": "Gouden Keeper",
                        "desc": "Sportpak met gouden helm en reddingsreflexen.",
                        "icon": "🥅",
                        "hoodie": "#f59e0b",
                        "hoodieDark": "#92400e",
                        "pants": "#1d4ed8",
                        "bag": "#fef3c7",
                        "hat": "helmet",
                        "trail": "rgba(251,191,36,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_moon_moth",
                        "name": "Maanvlinder",
                        "desc": "Paarse vleugelsfeer met zilveren halo.",
                        "icon": "🦋",
                        "hoodie": "#a78bfa",
                        "hoodieDark": "#6d28d9",
                        "pants": "#312e81",
                        "bag": "#e9d5ff",
                        "hat": "halo",
                        "trail": "rgba(196,181,253,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_candy_cadet",
                        "name": "Snoepkadet",
                        "desc": "Pepermuntstrepen en een vrolijke strik.",
                        "icon": "🍬",
                        "hoodie": "#fb7185",
                        "hoodieDark": "#be123c",
                        "pants": "#0f766e",
                        "bag": "#5eead4",
                        "hat": "bow",
                        "trail": "rgba(253,164,175,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_emerald_dragon",
                        "name": "Smaragddraak",
                        "desc": "Draakgroene jas met puntige schubben.",
                        "icon": "🐉",
                        "hoodie": "#059669",
                        "hoodieDark": "#064e3b",
                        "pants": "#064e3b",
                        "bag": "#fbbf24",
                        "hat": "antlers",
                        "trail": "rgba(52,211,153,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_disco_desk",
                        "name": "Disco-DJ",
                        "desc": "Glitterbroek, koptelefoon en discobalsporen.",
                        "icon": "🪩",
                        "hoodie": "#7c3aed",
                        "hoodieDark": "#4c1d95",
                        "pants": "#db2777",
                        "bag": "#22d3ee",
                        "hat": "headphones",
                        "trail": "rgba(192,132,252,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_cloud_cadet",
                        "name": "Wolkenkadet",
                        "desc": "Witte wolkenjas met pluizige oortjes.",
                        "icon": "☁️",
                        "hoodie": "#e0f2fe",
                        "hoodieDark": "#7dd3fc",
                        "pants": "#64748b",
                        "bag": "#ffffff",
                        "hat": "cat",
                        "trail": "rgba(186,230,253,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_tiger_tutor",
                        "name": "Tijgerdocent",
                        "desc": "Oranje strepen en een tijgerkop.",
                        "icon": "🐯",
                        "hoodie": "#ea580c",
                        "hoodieDark": "#9a3412",
                        "pants": "#1c1917",
                        "bag": "#facc15",
                        "hat": "fox",
                        "trail": "rgba(251,146,60,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_jade_jester",
                        "name": "Jade-joker",
                        "desc": "Smaragdgroene grappenmaker met feeststrik.",
                        "icon": "🤹",
                        "hoodie": "#10b981",
                        "hoodieDark": "#047857",
                        "pants": "#7c2d12",
                        "bag": "#f97316",
                        "hat": "bow",
                        "trail": "rgba(52,211,153,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_sakura_sprinter",
                        "name": "Sakura-sprinter",
                        "desc": "Kersenbloesemroze pak met zijden band.",
                        "icon": "🌺",
                        "hoodie": "#fb7185",
                        "hoodieDark": "#be123c",
                        "pants": "#1e3a8a",
                        "bag": "#f9a8d4",
                        "hat": "sweatband",
                        "trail": "rgba(253,164,175,.8)",
                        "rarity": "uncommon",
                        "price": 290
            },
            {
                        "id": "pack_ice_cream_ace",
                        "name": "IJsjes-Ace",
                        "desc": "Drielaags pastelpak met hoorntjeshoed.",
                        "icon": "🍦",
                        "hoodie": "#fda4af",
                        "hoodieDark": "#be185d",
                        "pants": "#7c3aed",
                        "bag": "#fef3c7",
                        "hat": "chef",
                        "trail": "rgba(251,207,232,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_thunder_mascot",
                        "name": "Dondermascotte",
                        "desc": "Bliksemsnelle teamlook met elektrische kuif.",
                        "icon": "⚡",
                        "hoodie": "#facc15",
                        "hoodieDark": "#a16207",
                        "pants": "#1d4ed8",
                        "bag": "#111827",
                        "hat": "antenna",
                        "trail": "rgba(253,224,71,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_deep_sea_diver",
                        "name": "Diepzeeduiker",
                        "desc": "Aqua-duikpak met ronde duikbril.",
                        "icon": "🐠",
                        "hoodie": "#0891b2",
                        "hoodieDark": "#164e63",
                        "pants": "#0f172a",
                        "bag": "#fb7185",
                        "hat": "goggles",
                        "trail": "rgba(34,211,238,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_pumpkin_prefect",
                        "name": "Pompoenprefect",
                        "desc": "Herfstige prefect met pompoenhoed.",
                        "icon": "🎃",
                        "hoodie": "#ea580c",
                        "hoodieDark": "#7c2d12",
                        "pants": "#14532d",
                        "bag": "#facc15",
                        "hat": "wizard",
                        "trail": "rgba(251,146,60,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_snow_fox",
                        "name": "Sneeuwvos",
                        "desc": "Witte winterjas met zilveren vossenoren.",
                        "icon": "🦊",
                        "hoodie": "#f8fafc",
                        "hoodieDark": "#94a3b8",
                        "pants": "#0c4a6e",
                        "bag": "#38bdf8",
                        "hat": "fox",
                        "trail": "rgba(224,242,254,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_magma_miner",
                        "name": "Magma-mijnwerker",
                        "desc": "Steenkoolpak met een gloeiende mijnhelm.",
                        "icon": "⛏️",
                        "hoodie": "#44403c",
                        "hoodieDark": "#1c1917",
                        "pants": "#292524",
                        "bag": "#f97316",
                        "hat": "helmet",
                        "trail": "rgba(251,146,60,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_prism_punk",
                        "name": "Prisma-punk",
                        "desc": "Iridescente jas met neonhanenkam.",
                        "icon": "💎",
                        "hoodie": "#8b5cf6",
                        "hoodieDark": "#5b21b6",
                        "pants": "#be123c",
                        "bag": "#22d3ee",
                        "hat": "mohawk",
                        "trail": "rgba(196,181,253,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_skyline_skater",
                        "name": "Daklijnskater",
                        "desc": "Streetwear met stadslichtspoor.",
                        "icon": "🛹",
                        "hoodie": "#0f766e",
                        "hoodieDark": "#134e4a",
                        "pants": "#334155",
                        "bag": "#f97316",
                        "hat": "cap",
                        "trail": "rgba(45,212,191,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_golden_ghoul",
                        "name": "Gouden Spook",
                        "desc": "Mintlook met een gouden zweefkrans.",
                        "icon": "👻",
                        "hoodie": "#a7f3d0",
                        "hoodieDark": "#047857",
                        "pants": "#064e3b",
                        "bag": "#facc15",
                        "hat": "halo",
                        "trail": "rgba(110,231,183,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_chess_champion",
                        "name": "Schaakkampioen",
                        "desc": "Zwart-wit tactiekpak met koningskroon.",
                        "icon": "♟️",
                        "hoodie": "#f8fafc",
                        "hoodieDark": "#475569",
                        "pants": "#111827",
                        "bag": "#facc15",
                        "hat": "crown",
                        "trail": "rgba(226,232,240,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_ruby_rogue",
                        "name": "Robijn-Renner",
                        "desc": "Robijnrode ninja-outfit met vlammend spoor.",
                        "icon": "💠",
                        "hoodie": "#be123c",
                        "hoodieDark": "#7f1d1d",
                        "pants": "#1e1b4b",
                        "bag": "#fbbf24",
                        "hat": "ninja",
                        "trail": "rgba(251,113,133,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_solar_sorcerer",
                        "name": "Zonne-tovenaar",
                        "desc": "Zonnegouden mantel met paarse sterren.",
                        "icon": "🔮",
                        "hoodie": "#f59e0b",
                        "hoodieDark": "#92400e",
                        "pants": "#581c87",
                        "bag": "#c4b5fd",
                        "hat": "wizard",
                        "trail": "rgba(251,191,36,.8)",
                        "rarity": "rare",
                        "price": 430
            },
            {
                        "id": "pack_galaxy_kitten",
                        "name": "Melkwegkat",
                        "desc": "Sterrenhemelpak met kattenoren en komeetspoor.",
                        "icon": "🐱",
                        "hoodie": "#312e81",
                        "hoodieDark": "#1e1b4b",
                        "pants": "#111827",
                        "bag": "#f472b6",
                        "hat": "cat",
                        "trail": "rgba(167,139,250,.8)",
                        "rarity": "epic",
                        "price": 650
            },
            {
                        "id": "pack_coral_queen",
                        "name": "Koraalkoningin",
                        "desc": "Koraalroze mantel met schelpenkroon.",
                        "icon": "🪸",
                        "hoodie": "#fb7185",
                        "hoodieDark": "#9f1239",
                        "pants": "#0e7490",
                        "bag": "#fef3c7",
                        "hat": "crown",
                        "trail": "rgba(253,164,175,.8)",
                        "rarity": "epic",
                        "price": 650
            },
            {
                        "id": "pack_clockwork_scholar",
                        "name": "Uurwerkgeleerde",
                        "desc": "Messing mechaniekpak met tandwielantenne.",
                        "icon": "⚙️",
                        "hoodie": "#b45309",
                        "hoodieDark": "#78350f",
                        "pants": "#334155",
                        "bag": "#fbbf24",
                        "hat": "antenna",
                        "trail": "rgba(245,158,11,.8)",
                        "rarity": "epic",
                        "price": 650
            },
            {
                        "id": "pack_phantom_painter",
                        "name": "Fantoomschilder",
                        "desc": "Nachtpaarse jas met zwevende halo.",
                        "icon": "🎨",
                        "hoodie": "#6d28d9",
                        "hoodieDark": "#3b0764",
                        "pants": "#111827",
                        "bag": "#22d3ee",
                        "hat": "halo",
                        "trail": "rgba(192,132,252,.8)",
                        "rarity": "epic",
                        "price": 650
            },
            {
                        "id": "pack_sapphire_samurai",
                        "name": "Saffier-samoerai",
                        "desc": "Blauwe pantserjas met trotse topknot.",
                        "icon": "🗡️",
                        "hoodie": "#1d4ed8",
                        "hoodieDark": "#1e3a8a",
                        "pants": "#0f172a",
                        "bag": "#ef4444",
                        "hat": "samurai",
                        "trail": "rgba(96,165,250,.8)",
                        "rarity": "epic",
                        "price": 650
            },
            {
                        "id": "pack_rose_royalty",
                        "name": "Rozenadel",
                        "desc": "Fluweelrode koninklijke outfit met goud.",
                        "icon": "🌹",
                        "hoodie": "#be123c",
                        "hoodieDark": "#881337",
                        "pants": "#7c2d12",
                        "bag": "#facc15",
                        "hat": "crown",
                        "trail": "rgba(251,113,133,.8)",
                        "rarity": "epic",
                        "price": 650
            },
            {
                        "id": "pack_storm_herald",
                        "name": "Stormbode",
                        "desc": "Onweersgrijze jas met bliksemhoorns.",
                        "icon": "🌩️",
                        "hoodie": "#475569",
                        "hoodieDark": "#1e293b",
                        "pants": "#0f172a",
                        "bag": "#38bdf8",
                        "hat": "devil",
                        "trail": "rgba(125,211,252,.8)",
                        "rarity": "epic",
                        "price": 650
            },
            {
                        "id": "pack_jungle_legend",
                        "name": "Junglelegende",
                        "desc": "Diepgroene avonturierslook met bladkroon.",
                        "icon": "🌴",
                        "hoodie": "#15803d",
                        "hoodieDark": "#14532d",
                        "pants": "#78350f",
                        "bag": "#facc15",
                        "hat": "antlers",
                        "trail": "rgba(74,222,128,.8)",
                        "rarity": "epic",
                        "price": 650
            },
            {
                        "id": "pack_phoenix_captain",
                        "name": "Feniks-kapitein",
                        "desc": "Vuurrode jas en gouden vleugelkroon.",
                        "icon": "🔥",
                        "hoodie": "#ef4444",
                        "hoodieDark": "#7f1d1d",
                        "pants": "#7c2d12",
                        "bag": "#facc15",
                        "hat": "crown",
                        "trail": "rgba(251,146,60,.8)",
                        "rarity": "legendary",
                        "price": 1100
            },
            {
                        "id": "pack_crystal_emperor",
                        "name": "Kristalkeizer",
                        "desc": "Prismatisch pak met ijsblauwe kroon.",
                        "icon": "👑",
                        "hoodie": "#a5f3fc",
                        "hoodieDark": "#0e7490",
                        "pants": "#312e81",
                        "bag": "#e9d5ff",
                        "hat": "icecrown",
                        "trail": "rgba(103,232,249,.8)",
                        "rarity": "legendary",
                        "price": 1100
            },
            {
                        "id": "pack_void_voyager",
                        "name": "Leegtevaarder",
                        "desc": "Sterloos universumpak met donkere halo.",
                        "icon": "🪐",
                        "hoodie": "#111827",
                        "hoodieDark": "#030712",
                        "pants": "#312e81",
                        "bag": "#a78bfa",
                        "hat": "halo",
                        "trail": "rgba(139,92,246,.8)",
                        "rarity": "legendary",
                        "price": 1100
            },
            {
                        "id": "pack_rainbow_legend",
                        "name": "Regenbooglegende",
                        "desc": "Kampioensmantel met alle schoolkleuren.",
                        "icon": "🏆",
                        "hoodie": "#ec4899",
                        "hoodieDark": "#7c3aed",
                        "pants": "#0f766e",
                        "bag": "#facc15",
                        "hat": "mortarboard",
                        "trail": "rgba(240,171,252,.8)",
                        "rarity": "legendary",
                        "price": 1100
            }
];

        PACK_SKINS.push({ id: 'pack_aurora_ace', name: 'Noorderlicht-Ace', desc: 'Poollichtmantel met een glanzende kampioenspet.', icon: '🌌', hoodie: '#38bdf8', hoodieDark: '#075985', pants: '#312e81', bag: '#f0abfc', hat: 'icecrown', trail: 'rgba(125,211,252,.9)', rarity: 'legendary', price: 1100 });

        const CAMPAIGN_LEVELS = [
            { id: 1, title: 'De eerste bel', school: 'Parkzicht College', difficulty: 'Easy', icon: '🏫', theme: 'Zonnige start', colors: ['#fef3c7','#fde68a','#64748b','#2563eb','#60a5fa'], layout: ['lockers','gym','pit','teachers','stairs','lockers'] },
            { id: 2, title: 'Regenbooggang', school: 'Basisschool Regenboog', difficulty: 'Easy', icon: '🌈', theme: 'Kleurengang', colors: ['#fee2e2','#fecaca','#57534e','#be123c','#fb7185'], layout: ['teachers','gym','coins','lockers','pit','gym'] },
            { id: 3, title: 'Stilte in de bieb', school: 'Bibliotheek Lyceum', difficulty: 'Easy', icon: '📚', theme: 'Boekenbergen', colors: ['#dcfce7','#bbf7d0','#475569','#166534','#4ade80'], layout: ['library','stairs','teachers','library','moving','lockers'] },
            { id: 4, title: 'Gymzaal-glijbaan', school: 'Sportcampus De Sprint', difficulty: 'Easy', icon: '🏀', theme: 'Sportvloer', colors: ['#dbeafe','#bfdbfe','#334155','#1d4ed8','#38bdf8'], layout: ['gym','pit','gym','teachers','moving','stairs'] },
            { id: 5, title: 'De natte practicumgang', school: 'Morgenrood College', difficulty: 'Medium', icon: '🧪', theme: 'Scheikundelab', colors: ['#cffafe','#a5f3fc','#164e63','#0e7490','#22d3ee'], layout: ['moving','projectiles','pit','teachers','library','gym'] },
            { id: 6, title: 'Kunst zonder vloer', school: 'Atelier Lyceum', difficulty: 'Medium', icon: '🎨', theme: 'Verfspatten', colors: ['#fae8ff','#f5d0fe','#581c87','#a21caf','#e879f9'], layout: ['stairs','pit','moving','teachers','coins','library'] },
            { id: 7, title: 'Plafondroute', school: 'Technasium Polaris', difficulty: 'Medium', icon: '🧲', theme: 'Zwaartekrachtlab', colors: ['#e0e7ff','#c7d2fe','#312e81','#4338ca','#818cf8'], layout: ['lockers','ceiling','teachers','pit','ceiling','gym'] },
            { id: 8, title: 'Aula na sluitingstijd', school: 'Noorderlicht Lyceum', difficulty: 'Medium', icon: '🎭', theme: 'Nachtelijke aula', colors: ['#e0f2fe','#bae6fd','#1e293b','#0369a1','#7dd3fc'], layout: ['teachers','projectiles','library','moving','pit','stairs'] },
            { id: 9, title: 'De toetsweek-tunnel', school: 'Sint Antonius', difficulty: 'Hard', icon: '📝', theme: 'Toetsalarm', colors: ['#ffedd5','#fed7aa','#7c2d12','#c2410c','#fb923c'], layout: ['pit','teachers','moving','projectiles','stairs','pit','gym'] },
            { id: 10, title: 'Kluisjeschaos', school: 'Westpoort Scholengroep', difficulty: 'Hard', icon: '🔐', theme: 'Kluisjeslabyrint', colors: ['#fce7f3','#fbcfe8','#831843','#be185d','#f472b6'], layout: ['lockers','pit','lockers','teachers','moving','lockers','projectiles'] },
            { id: 11, title: 'De rectorroute', school: 'Koninklijk Atheneum', difficulty: 'Hard', icon: '👔', theme: 'Bestuursvleugel', colors: ['#fef9c3','#fef08a','#713f12','#a16207','#facc15'], layout: ['teachers','stairs','projectiles','moving','library','pit','teachers'] },
            { id: 12, title: 'Onder de sterrenkoepel', school: 'Sterrenwacht College', difficulty: 'Hard', icon: '🌌', theme: 'Nachtlaboratorium', colors: ['#e9d5ff','#d8b4fe','#3b0764','#7e22ce','#c084fc'], layout: ['ceiling','moving','projectiles','teachers','ceiling','pit','stairs'] },
            { id: 13, title: 'De dondertrap', school: 'Bliksem Mavo', difficulty: 'Extreme', icon: '⚡', theme: 'Onweersschool', colors: ['#e2e8f0','#cbd5e1','#0f172a','#334155','#facc15'], layout: ['pit','moving','projectiles','stairs','teachers','pit','ceiling','gym'] },
            { id: 14, title: 'Koude kantine', school: 'Noordpool College', difficulty: 'Extreme', icon: '❄️', theme: 'Bevroren school', colors: ['#e0f2fe','#bae6fd','#0c4a6e','#075985','#7dd3fc'], layout: ['moving','pit','teachers','ceiling','library','projectiles','pit','stairs'] },
            { id: 15, title: 'De geheime verdieping', school: 'Ondergrondse Campus', difficulty: 'Extreme', icon: '🕳️', theme: 'Verborgen gangen', colors: ['#d1fae5','#a7f3d0','#064e3b','#047857','#34d399'], layout: ['lockers','ceiling','pit','moving','teachers','projectiles','ceiling','library'] },
            { id: 16, title: 'Examenontsnapping', school: 'Examenlyceum', difficulty: 'Extreme', icon: '📋', theme: 'Examenalarm', colors: ['#ffe4e6','#fecdd3','#881337','#be123c','#fb7185'], layout: ['projectiles','teachers','pit','moving','stairs','ceiling','projectiles','gym'] },
            { id: 17, title: 'De zwarte gang', school: 'Nachtmerrie College', difficulty: 'Hell', icon: '🌑', theme: 'Schaduwschool', colors: ['#ddd6fe','#c4b5fd','#1e1b4b','#4c1d95','#a78bfa'], layout: ['ceiling','pit','projectiles','teachers','moving','ceiling','stairs','pit','library'] },
            { id: 18, title: 'Rector versus leerling', school: 'Fort Verzuim', difficulty: 'Hell', icon: '🛡️', theme: 'Fortificatie', colors: ['#fecaca','#fca5a5','#450a0a','#991b1b','#f87171'], layout: ['teachers','moving','pit','projectiles','ceiling','teachers','stairs','pit','gym'] },
            { id: 19, title: 'De eindeloze herkansing', school: 'Herkansingsinstituut', difficulty: 'Hell', icon: '🔁', theme: 'Herhalingslab', colors: ['#fae8ff','#e9d5ff','#3f0b5b','#86198f','#d946ef'], layout: ['pit','moving','ceiling','projectiles','teachers','pit','moving','ceiling','stairs'] },
            { id: 20, title: 'Detention: eindbaas', school: 'Huiswerklokaal 0.14', difficulty: 'Hell', icon: '🔥', theme: 'De laatste straf', colors: ['#fee2e2','#fecaca','#450a0a','#7f1d1d','#f97316'], layout: ['teachers','pit','ceiling','projectiles','moving','teachers','ceiling','pit','gym','library'] }
        ];

        const CAMPAIGN_DIFFICULTY = {
            Easy: { speed: 0.92, gap: 0.86, enemy: 0.88, powerup: 0.52 },
            Medium: { speed: 0.98, gap: 0.96, enemy: 0.98, powerup: 0.38 },
            Hard: { speed: 1.04, gap: 1.08, enemy: 1.08, powerup: 0.31 },
            Extreme: { speed: 1.10, gap: 1.18, enemy: 1.18, powerup: 0.26 },
            Hell: { speed: 1.16, gap: 1.25, enemy: 1.28, powerup: 0.22 }
        };

        const CAMPAIGN_ROUTES = {
            1: ['lockers','classroom','pit','teachers','stairs','gym','coins','cafeteria','moving','lockers','teachers','courtyard'],
            2: ['teachers','cafeteria','gym','coins','lockers','pit','courtyard','stairs','art','moving','classroom','music'],
            3: ['library','stairs','teachers','library','moving','classroom','music','pit','bookshelf','cafeteria','library','courtyard'],
            4: ['gym','pit','gym','teachers','moving','stairs','cafeteria','courtyard','gym','classroom','pit','music'],
            5: ['science','moving','projectiles','pit','teachers','lab','library','gym','science','stairs','aquarium','computer'],
            6: ['art','stairs','pit','moving','teachers','coins','library','art','courtyard','music','paint','assembly'],
            7: ['ceiling','lockers','teachers','pit','ceiling','gym','computer','stairs','science','moving','ceiling','courtyard'],
            8: ['teachers','projectiles','library','moving','pit','stairs','music','assembly','computer','courtyard','teachers','aquarium'],
            9: ['pit','teachers','moving','projectiles','stairs','pit','gym','classroom','computer','science','cafeteria','teachers','art'],
            10: ['lockers','pit','lockers','teachers','moving','lockers','projectiles','classroom','cafeteria','courtyard','computer','lockers','boss'],
            11: ['teachers','stairs','projectiles','moving','library','pit','teachers','assembly','classroom','music','boss','courtyard','science'],
            12: ['ceiling','moving','projectiles','teachers','ceiling','pit','stairs','aquarium','computer','music','ceiling','science','courtyard'],
            13: ['pit','moving','projectiles','stairs','teachers','pit','ceiling','gym','computer','science','boss','courtyard','projectiles','art'],
            14: ['aquarium','moving','pit','teachers','ceiling','library','projectiles','pit','stairs','science','aquarium','courtyard','computer','gym'],
            15: ['lockers','ceiling','pit','moving','teachers','projectiles','ceiling','library','computer','aquarium','boss','courtyard','science','art'],
            16: ['projectiles','teachers','pit','moving','stairs','ceiling','projectiles','gym','classroom','computer','science','boss','projectiles','assembly'],
            17: ['ceiling','pit','projectiles','teachers','moving','ceiling','stairs','pit','library','computer','aquarium','boss','ceiling','art'],
            18: ['teachers','moving','pit','projectiles','ceiling','teachers','stairs','pit','gym','cafeteria','computer','boss','courtyard','science'],
            19: ['pit','moving','ceiling','projectiles','teachers','pit','moving','ceiling','stairs','aquarium','computer','boss','science','art','courtyard'],
            20: ['teachers','pit','ceiling','projectiles','moving','teachers','ceiling','pit','gym','library','boss','computer','aquarium','science','courtyard']
        };
        const CAMPAIGN_FLOOR_STYLES = ['wood','rainbow','library','court','laboratory','paint','circuit','midnight','warning','locker','marble','orbit','storm','ice','pipes','exam','nebula','fortress','glitch','lava'];
        CAMPAIGN_LEVELS.forEach((level, index) => {
            level.layout = CAMPAIGN_ROUTES[level.id];
            level.floorStyle = CAMPAIGN_FLOOR_STYLES[index];
            level.segmentCount = level.layout.length;
        });

        const UPGRADES = [
            {
                id: 'magnet',
                name: 'Munt Magneet',
                desc: 'Trekt munten in de buurt automatisch naar je toe.',
                icon: '🧲',
                maxLevel: 3,
                prices: [80, 180, 350]
            },
            {
                id: 'sneakers',
                name: 'Springveren Sneakers',
                desc: 'Verhoogt je sprongkracht en dubbele sprong.',
                icon: '👟',
                maxLevel: 3,
                prices: [90, 200, 380]
            },
            {
                id: 'dash',
                name: 'Turbo Dash',
                desc: 'Laadt je Dash-kracht veel sneller op.',
                icon: '⚡',
                maxLevel: 3,
                prices: [75, 160, 320]
            }
        ];

        const PUNISHMENTS = [
            "4.892 bladzijden wiskunde maken zonder rekenmachine!",
            "Alle 12 delen van de Dikke Van Dale met de hand overschrijven!",
            "Tot het jaar 3026 onregelmatige werkwoorden vervoegen!",
            "99.999 keer op het bord schrijven: 'Ik mag niet rennen in de gang'!",
            "Alle kauwgom onder elke schoolbank van Nederland wegkrabben!",
            "Een spreekbeurt van 48 uur houden over de geschiedenis van het nietje!",
            "Elke zaterdag tot je pensioen nablijven in lokaal 0.14!"
        ];

        // ==========================================
        // 3. OPSLAG & META STATE (LOCALSTORAGE)
        // ==========================================
        const STORAGE_KEY = 'huiswerklokaal_25d_save_v3';

        function loadSaveData() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('huiswerklokaal_25d_save_v2');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    return {
                        coins: parsed.coins || 0,
                        highscore: parsed.highscore || 0,
                        unlockedSkins: Array.isArray(parsed.unlockedSkins) ? parsed.unlockedSkins : ['student'],
                        equippedSkin: parsed.equippedSkin || 'student',
                        upgrades: {
                            magnet: parsed.upgrades?.magnet || 0,
                            sneakers: parsed.upgrades?.sneakers || 0,
                            dash: parsed.upgrades?.dash || 0
                        },
                        teacherName: parsed.teacherName || 'Meneer Van Dijk',
                        janitorName: parsed.janitorName || 'Conciërge Henk',
                        campaignUnlockedLevel: Math.max(1, Math.min(20, Number(parsed.campaignUnlockedLevel) || 1)),
                        campaignClears: Array.isArray(parsed.campaignClears) ? parsed.campaignClears.filter((n) => Number.isInteger(n) && n >= 1 && n <= 20) : []
                    };
                }
            } catch (e) {
                console.warn('Kon opslag niet laden:', e);
            }
            return {
                coins: 0,
                highscore: 0,
                unlockedSkins: ['student'],
                equippedSkin: 'student',
                upgrades: { magnet: 0, sneakers: 0, dash: 0 },
                teacherName: 'Meneer Van Dijk',
                janitorName: 'Conciërge Henk',
                campaignUnlockedLevel: 1,
                campaignClears: []
            };
        }

        let saveData = loadSaveData();

        function persistSaveData() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
            } catch (e) {
                console.warn('Kon opslag niet bewaren:', e);
            }
        }

        const SKIN_PACKS = [
            { id: 'starter', name: 'Krijt-kist', price: 220, icon: '🧰', rarities: ['common', 'uncommon'], desc: 'Een verrassingslook uit de gewone en bijzondere collectie.' },
            { id: 'neon', name: 'Neon-kluisje', price: 520, icon: '🔮', rarities: ['uncommon', 'rare', 'epic'], desc: 'Meer kans op zeldzame schoolstijl en neonsporen.' },
            { id: 'legend', name: 'Rector-koffer', price: 1100, icon: '👑', rarities: ['rare', 'epic', 'legendary'], desc: 'De spannendste kist: alleen rare, epic of legendarische skins.' }
        ];
        const RARITY_LABELS = { common: 'Gewoon', uncommon: 'Bijzonder', rare: 'Zeldzaam', epic: 'Episch', legendary: 'Legendarisch' };

        function availableOutfits() {
            return [...OUTFITS, ...EXPANSION_OUTFITS, ...PACK_SKINS];
        }

        function getEquippedOutfit() {
            return [...OUTFITS, ...EXPANSION_OUTFITS, ...PACK_SKINS].find(o => o.id === saveData.equippedSkin) || OUTFITS[0];
        }

        function buySkinPack(packId) {
            const pack = SKIN_PACKS.find((entry) => entry.id === packId);
            if (!pack || saveData.coins < pack.price) return false;
            const unowned = PACK_SKINS.filter((skin) => pack.rarities.includes(skin.rarity) && !saveData.unlockedSkins.includes(skin.id));
            if (!unowned.length) return false;
            saveData.coins -= pack.price;
            const skin = unowned[Math.floor(Math.random() * unowned.length)];
            saveData.unlockedSkins.push(skin.id);
            saveData.equippedSkin = skin.id;
            persistSaveData();
            sfx.playBuy();
            updateAllCoinAndMetaUI();
            renderShopItems();
            const result = document.getElementById('packReveal');
            if (result) {
                result.innerHTML = `<span class="pack-reveal__glow">${skin.icon}</span><span><b>${skin.name}</b><small>${RARITY_LABELS[skin.rarity]} · toegevoegd en meteen aangetrokken</small></span>`;
                result.classList.remove('hidden');
                result.classList.add('is-revealing');
                window.setTimeout(() => result.classList.remove('is-revealing'), 650);
            }
            return skin;
        }

        // ==========================================
        // 4. CANVAS, CAMERA & WERELD-COÖRDINATEN
        // ==========================================
        const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');
        const gameContainer = document.getElementById('gameContainer');

        let width = 960;
        let height = 560;
        let groundY = 460;

        // 2.5D Perspectief Extrusie Constanten
        const DEPTH_X = 24;
        const DEPTH_Y = -14;

        let gameState = 'START'; // START, PLAYING, GAMEOVER, LEVELCLEAR
        let gameMode = 'classic';
        let currentCampaignLevel = null;
        let campaignChunkIndex = 0;
        let campaignEndX = 0;
        let gravityZones = [];
        let lastTime = 0;
        let startWorldX = 280;
        let distanceMeters = 0;
        let runCoins = 0;
        let runStomps = 0;
        let screenShake = 0;
        let activeShopTab = 'outfits';
        let lastChunkType = -1;
        let bannerTimeout = null;

        // Responsieve Camera met Look-Ahead & Zoom
        const camera = {
            x: 0,
            y: 0,
            lookAheadX: 160,
            zoom: 1.0
        };

        // Input status
        const keys = {
            left: false,
            right: false,
            down: false
        };

        // Speler object (in echte wereldcoördinaten!)
        const player = {
            x: 280,
            y: 380,
            w: 38,
            h: 64,
            normalH: 64,
            duckH: 36,
            vx: 0,
            vy: 0,
            grounded: false,
            jumpsLeft: 2,
            isDucking: false,
            dashTimer: 0,
            dashCooldown: 0,
            invulnTimer: 0,
            shield: false,
            boostTimer: 0,
            superJumpTimer: 0,
            magnetTimer: 0,
            slowEnemiesTimer: 0,
            gravityInverted: false,
            lives: 3,
            squashX: 1,
            squashY: 1,
            animFrame: 0,
            trail: [],
            jumpPower: 650
        };

        // Lijst van achtervolgers (meerdere docenten + de grote snelle Conciërge!)
        let chasers = [];
        let spawnedMilestones = {
            teacher2: false,
            janitor: false,
            teacher3: false,
            teacher4: false
        };

        // Wereld entiteiten
        let platforms = [];
        let pits = [];
        let teacherGroups = [];
        let coins = [];
        let projectiles = [];
        let powerups = [];
        let particles = [];
        let floatingTexts = [];
        let lockersBg = [];

        let nextChunkX = 900;
        let nextLockerBgX = -200;
        let nextProjectileTimer = 2.4;

        function randRange(min, max) {
            return min + Math.random() * (max - min);
        }
        function randInt(min, max) {
            return Math.floor(randRange(min, max + 1));
        }

        function showReinforcementAlert(title, sub, isJanitor = false) {
            const banner = document.getElementById('reinforcementBanner');
            const card = document.getElementById('reinforcementCard');
            document.getElementById('reinforcementTitle').textContent = title;
            document.getElementById('reinforcementSub').textContent = sub;

            card.className = `alert-banner ${isJanitor ? 'bg-amber-600 border-yellow-200' : 'bg-red-600 border-amber-300'} text-white px-4 py-2.5 rounded-2xl border-2 shadow-2xl text-center`;
            banner.classList.remove('hidden');

            // Reset animatie
            card.style.animation = 'none';
            card.offsetHeight;
            card.style.animation = '';

            sfx.playAlert(isJanitor);
            if (isJanitor) screenShake = 11;

            if (bannerTimeout) clearTimeout(bannerTimeout);
            bannerTimeout = setTimeout(() => {
                banner.classList.add('hidden');
            }, 3200);
        }

        function createChaser(opts) {
            return {
                x: opts.x,
                y: groundY - opts.h,
                w: opts.w,
                h: opts.h,
                vx: 0,
                vy: 0,
                grounded: true,
                jumpCooldown: 0,
                animFrame: Math.random() * 6,
                name: opts.name,
                role: opts.role || 'teacher', // 'teacher' of 'janitor'
                shirtColor: opts.shirtColor || '#dc2626',
                speedMult: opts.speedMult || 1.0,
                jumpPower: opts.jumpPower || 720,
                preferredOffset: opts.preferredOffset || 0
            };
        }

        // ==========================================
        // 5. RESIZE & RESPONSIVE CANVAS
        // ==========================================
        function resizeCanvas() {
            const rect = gameContainer.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = rect.width;
            height = rect.height;
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const oldGroundY = groundY;
            groundY = Math.round(height * 0.80);

            if (gameState !== 'PLAYING') {
                player.y = groundY - player.h;
                chasers.forEach(c => c.y = groundY - c.h);
            } else if (oldGroundY) {
                const diff = groundY - oldGroundY;
                player.y += diff;
                chasers.forEach(c => c.y += diff);
                platforms.forEach(p => {
                    p.y += diff;
                    if (p.baseY !== undefined) p.baseY += diff;
                });
                teacherGroups.forEach(tg => tg.y += diff);
                coins.forEach(c => c.y += diff);
                powerups.forEach(pu => pu.y += diff);
                projectiles.forEach(pr => pr.y += diff);
            }
        }

        window.addEventListener('resize', resizeCanvas);

        // ==========================================
        // 6. Rijke WILLEKEURIGE WERELD GENERATIE (11 CHUNKS)
        // ==========================================
        function initWorld() {
            startWorldX = 280;
            distanceMeters = 0;
            runCoins = 0;
            runStomps = 0;
            screenShake = 0;
            lastChunkType = -1;
            campaignChunkIndex = 0;
            campaignEndX = 0;
            gravityZones = [];

            spawnedMilestones = {
                teacher2: false,
                janitor: false,
                teacher3: false,
                teacher4: false
            };

            const sneakersLvl = saveData.upgrades.sneakers;
            player.x = startWorldX;
            player.h = player.normalH;
            player.y = groundY - player.h;
            player.vx = 0;
            player.vy = 0;
            player.grounded = true;
            player.jumpsLeft = 2;
            player.isDucking = false;
            player.dashTimer = 0;
            player.dashCooldown = 0;
            player.invulnTimer = 0;
            player.shield = false;
            player.boostTimer = 0;
            player.superJumpTimer = 0;
            player.magnetTimer = 0;
            player.slowEnemiesTimer = 0;
            player.gravityInverted = false;
            player.lives = 3;
            player.squashX = 1;
            player.squashY = 1;
            player.trail = [];
            player.jumpPower = 650 + sneakersLvl * 48;

            // Start met de hoofd-docent achter je
            chasers = [
                createChaser({
                    x: startWorldX - 245,
                    w: 44,
                    h: 74,
                    name: saveData.teacherName,
                    role: 'teacher',
                    shirtColor: '#dc2626',
                    speedMult: 1.01,
                    jumpPower: 730,
                    preferredOffset: 0
                })
            ];

            camera.x = player.x - width * 0.28;
            camera.y = 0;
            camera.lookAheadX = 150;
            camera.zoom = 1.0;

            platforms = [];
            pits = [];
            teacherGroups = [];
            coins = [];
            projectiles = [];
            powerups = [];
            particles = [];
            floatingTexts = [];
            lockersBg = [];

            nextLockerBgX = -300;
            ensureBackgroundLockers(player.x + 2600);

            const startCoinY = groundY - randRange(75, 115);
            spawnCoinArc(startWorldX + 200, startCoinY, randInt(4, 6), randRange(36, 46));
            platforms.push({
                x: startWorldX + randRange(380, 460),
                y: groundY - randRange(80, 110),
                w: randRange(130, 175),
                h: 22,
                type: 'catwalk'
            });

            nextChunkX = startWorldX + 680;
            nextProjectileTimer = randRange(1.8, 3.0);
            while (nextChunkX < player.x + 2800 && canGenerateMoreChunks()) {
                generateNextChunk();
            }

            updateHUD(245);
        }

        function ensureBackgroundLockers(targetMaxX) {
            const lockerColors = gameMode === 'normal' && currentCampaignLevel
                ? [currentCampaignLevel.colors[3], currentCampaignLevel.colors[4], currentCampaignLevel.colors[2], currentCampaignLevel.colors[3], currentCampaignLevel.colors[4]]
                : ['#3b82f6', '#64748b', '#2563eb', '#0284c7', '#475569'];
            while (nextLockerBgX < targetMaxX) {
                const idx = Math.floor(nextLockerBgX / 180);
                lockersBg.push({
                    x: nextLockerBgX,
                    hasWindow: (Math.abs(idx) % 3 === 1),
                    color: lockerColors[Math.abs(idx) % lockerColors.length]
                });
                nextLockerBgX += 180;
            }
        }

        function spawnCoinArc(startX, peakY, count, spacing, arcHeight = 36) {
            for (let i = 0; i < count; i++) {
                const norm = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
                const arcOffset = (1 - norm * norm) * arcHeight;
                coins.push({
                    x: startX + i * spacing,
                    y: peakY - arcOffset,
                    r: 12,
                    phase: i * 0.5 + Math.random(),
                    collected: false
                });
            }
        }

        function spawnCoinLine(startX, y, count, spacing) {
            for (let i = 0; i < count; i++) {
                coins.push({
                    x: startX + i * spacing,
                    y: y,
                    r: 12,
                    phase: i * 0.4 + Math.random(),
                    collected: false
                });
            }
        }

        function maybeSpawnPowerup(x, y, chance = 0.28) {
            if (gameMode === 'normal' && currentCampaignLevel) {
                chance = Math.max(chance, CAMPAIGN_DIFFICULTY[currentCampaignLevel.difficulty].powerup);
            }
            if (Math.random() < chance) {
                const types = ['shield', 'boost', 'spring', 'hallpass', 'decoy', 'magnet', 'slow'];
                const type = gameMode === 'normal'
                    ? types[Math.floor(Math.random() * types.length)]
                    : (Math.random() < 0.55 ? 'shield' : 'boost');
                powerups.push({ x, y, type, phase: Math.random() * Math.PI * 2 });
            }
        }

        function generateNextChunk() {
            if (gameMode === 'normal' && currentCampaignLevel) {
                generateCampaignChunk();
                return;
            }
            const difficulty = Math.min(1, distanceMeters / 850);

            let chunkType = randInt(0, 10);
            if (chunkType === lastChunkType) {
                chunkType = (chunkType + randInt(1, 10)) % 11;
            }
            lastChunkType = chunkType;

            if (chunkType === 0) {
                const h1 = randRange(70, 95);
                const w1 = randRange(85, 115);
                platforms.push({ x: nextChunkX, y: groundY - h1, w: w1, h: h1, type: 'locker' });

                const gap1 = randRange(110, 155);
                const h2 = randRange(140, 175);
                const w2 = randRange(150, 210);
                platforms.push({ x: nextChunkX + gap1, y: groundY - h2, w: w2, h: 20, type: 'catwalk' });
                spawnCoinArc(nextChunkX + gap1 + 15, groundY - h2 - 42, randInt(4, 6), 38);

                if (Math.random() < 0.65) {
                    spawnTeacherGroup(nextChunkX + gap1 + 20, randInt(1, 2));
                }
                nextChunkX += gap1 + w2 + randRange(90, 140);

            } else if (chunkType === 1) {
                const matW = randRange(90, 115);
                platforms.push({ x: nextChunkX, y: groundY - 26, w: matW, h: 26, type: 'gymmat' });
                spawnCoinArc(nextChunkX + 55, groundY - 235, randInt(5, 7), 42, 48);

                const highX = nextChunkX + randRange(240, 290);
                const highY = groundY - randRange(165, 200);
                const highW = randRange(155, 210);
                platforms.push({ x: highX, y: highY, w: highW, h: 22, type: 'catwalk' });
                maybeSpawnPowerup(highX + highW * 0.5, highY - 36, 0.42);

                nextChunkX = highX + highW + randRange(100, 150);

            } else if (chunkType === 2) {
                const pitW = randRange(155, 225) + difficulty * 35;
                pits.push({ x: nextChunkX, w: pitW });

                const platW = randRange(95, 125);
                const baseY = groundY - randRange(80, 115);
                platforms.push({
                    x: nextChunkX + pitW * 0.5 - platW * 0.5,
                    y: baseY,
                    w: platW,
                    h: 20,
                    type: 'moving',
                    baseY: baseY,
                    moveAmp: randRange(28, 48),
                    movePhase: Math.random() * Math.PI * 2
                });

                spawnCoinArc(nextChunkX + 20, baseY - 55, randInt(4, 5), 38);
                nextChunkX += pitW + randRange(120, 175);

            } else if (chunkType === 3) {
                const count = randInt(2, 3 + (difficulty > 0.5 ? 1 : 0));
                const groupStart = nextChunkX + randRange(120, 160);
                spawnTeacherGroup(groupStart, count);

                const bookH = randRange(68, 92);
                platforms.push({ x: nextChunkX, y: groundY - bookH, w: 105, h: bookH, type: 'bookshelf' });

                const bridgeW = count * 60 + 70;
                const bridgeY = groundY - randRange(148, 175);
                platforms.push({ x: groupStart - 20, y: bridgeY, w: bridgeW, h: 20, type: 'catwalk' });
                spawnCoinLine(groupStart, bridgeY - 34, count + 2, 42);

                nextChunkX = groupStart + bridgeW + randRange(110, 160);

            } else if (chunkType === 4) {
                const hLeft = randRange(75, 105);
                const hRight = randRange(95, 130);
                const gap = randRange(165, 220);

                platforms.push({ x: nextChunkX, y: groundY - hLeft, w: 110, h: hLeft, type: 'bookshelf' });
                if (Math.random() < 0.7) {
                    spawnTeacherGroup(nextChunkX + 125, 1);
                }
                spawnCoinArc(nextChunkX + 115, groundY - Math.max(hLeft, hRight) - 55, 4, 40);
                platforms.push({ x: nextChunkX + 110 + gap, y: groundY - hRight, w: 115, h: hRight, type: 'bookshelf' });

                nextChunkX += 225 + gap + randRange(100, 150);

            } else if (chunkType === 5) {
                platforms.push({ x: nextChunkX, y: groundY - 26, w: 92, h: 26, type: 'gymmat' });
                spawnCoinArc(nextChunkX + 45, groundY - 210, 4, 42);

                const secondMatX = nextChunkX + randRange(235, 285);
                platforms.push({ x: secondMatX, y: groundY - 26, w: 92, h: 26, type: 'gymmat' });
                spawnCoinArc(secondMatX + 45, groundY - 235, 5, 42);

                nextChunkX = secondMatX + randRange(220, 280);

            } else if (chunkType === 6) {
                const totalPitW = randRange(290, 370);
                pits.push({ x: nextChunkX, w: totalPitW });

                const step1Y = groundY - randRange(65, 95);
                const step2Y = groundY - randRange(105, 140);
                platforms.push({ x: nextChunkX + 45, y: step1Y, w: 95, h: 20, type: 'catwalk' });
                platforms.push({ x: nextChunkX + totalPitW - 145, y: step2Y, w: 100, h: 20, type: 'catwalk' });

                spawnCoinLine(nextChunkX + 55, step1Y - 32, 2, 40);
                spawnCoinLine(nextChunkX + totalPitW - 135, step2Y - 32, 3, 38);

                nextChunkX += totalPitW + randRange(110, 155);

            } else if (chunkType === 7) {
                const count = randInt(6, 9);
                const waveAmp = randRange(20, 45);
                const baseCoinY = groundY - randRange(75, 110);
                for (let i = 0; i < count; i++) {
                    coins.push({
                        x: nextChunkX + i * 42,
                        y: baseCoinY - Math.sin(i * 0.8) * waveAmp,
                        r: 12,
                        phase: i * 0.5,
                        collected: false
                    });
                }
                maybeSpawnPowerup(nextChunkX + count * 21, baseCoinY - 55, 0.55);
                if (Math.random() < 0.6) {
                    spawnTeacherGroup(nextChunkX + count * 42 + 40, randInt(1, 2));
                }
                nextChunkX += count * 42 + randRange(140, 200);

            } else if (chunkType === 8) {
                const hBase = 62;
                platforms.push({ x: nextChunkX, y: groundY - hBase, w: 85, h: hBase, type: 'locker' });
                platforms.push({ x: nextChunkX + 95, y: groundY - hBase * 1.85, w: 90, h: hBase * 1.85, type: 'locker' });
                platforms.push({ x: nextChunkX + 195, y: groundY - hBase, w: 85, h: hBase, type: 'locker' });

                spawnCoinArc(nextChunkX + 75, groundY - hBase * 1.85 - 48, 4, 38);
                maybeSpawnPowerup(nextChunkX + 140, groundY - hBase * 1.85 - 35, 0.35);

                nextChunkX += 310 + randRange(90, 140);

            } else if (chunkType === 9) {
                const tunnelW = randRange(180, 240);
                const tunnelY = groundY - 82;
                platforms.push({ x: nextChunkX, y: tunnelY, w: tunnelW, h: 22, type: 'catwalk' });

                spawnCoinLine(nextChunkX + 20, groundY - 30, 4, 45);
                spawnCoinLine(nextChunkX + 25, tunnelY - 34, 4, 45);

                nextChunkX += tunnelW + randRange(110, 165);

            } else {
                spawnTeacherGroup(nextChunkX + 30, 2);
                const midX = nextChunkX + 175;
                const midY = groundY - randRange(105, 130);
                platforms.push({ x: midX, y: midY, w: 120, h: 20, type: 'moving', baseY: midY, moveAmp: 22, movePhase: Math.random() * 6 });
                spawnCoinArc(midX + 10, midY - 40, 3, 40);
                spawnTeacherGroup(midX + 165, 2);

                nextChunkX = midX + 320 + randRange(90, 140);
            }
        }

        function canGenerateMoreChunks() {
            return gameMode !== 'normal' || !currentCampaignLevel || campaignChunkIndex < currentCampaignLevel.layout.length;
        }

        function generateCampaignChunk() {
            if (!currentCampaignLevel || campaignChunkIndex >= currentCampaignLevel.layout.length) return;
            const level = currentCampaignLevel;
            const rule = CAMPAIGN_DIFFICULTY[level.difficulty];
            const kind = level.layout[campaignChunkIndex++];
            const x = nextChunkX;
            const gapScale = rule.gap;
            let length = 360;

            if (kind === 'lockers') {
                const h = randRange(78, 112);
                platforms.push({ x, y: groundY - h, w: 112, h, type: 'locker' });
                platforms.push({ x: x + 165, y: groundY - 156, w: 150, h: 20, type: 'catwalk' });
                spawnCoinArc(x + 172, groundY - 205, 5, 34, 34);
                maybeSpawnPowerup(x + 240, groundY - 198, 0.22);
                length = 390;
            } else if (kind === 'pit') {
                const pitW = randRange(150, 205) * gapScale;
                pits.push({ x: x + 15, w: pitW });
                platforms.push({ x: x + 60, y: groundY - 74, w: 78, h: 18, type: 'catwalk' });
                platforms.push({ x: x + pitW - 34, y: groundY - 118, w: 88, h: 18, type: 'catwalk' });
                spawnCoinArc(x + 30, groundY - 150, 5, 38, 28);
                length = pitW + 225;
            } else if (kind === 'gym') {
                platforms.push({ x, y: groundY - 26, w: 104, h: 26, type: 'gymmat' });
                platforms.push({ x: x + 195, y: groundY - 165, w: 150, h: 20, type: 'catwalk' });
                spawnCoinArc(x + 65, groundY - 240, 6, 38, 42);
                maybeSpawnPowerup(x + 265, groundY - 205, 0.35);
                length = 400;
            } else if (kind === 'teachers') {
                const count = Math.max(1, Math.min(4, 1 + Math.floor(rule.enemy * 2)));
                spawnTeacherGroup(x + 105, count);
                platforms.push({ x: x + 20, y: groundY - 92, w: 92, h: 92, type: 'bookshelf' });
                platforms.push({ x: x + 165, y: groundY - 178, w: 190, h: 20, type: 'catwalk' });
                spawnCoinLine(x + 178, groundY - 215, 5, 36);
                length = 430;
            } else if (kind === 'library') {
                platforms.push({ x, y: groundY - 104, w: 116, h: 104, type: 'bookshelf' });
                platforms.push({ x: x + 146, y: groundY - 150, w: 94, h: 150, type: 'bookshelf' });
                platforms.push({ x: x + 278, y: groundY - 96, w: 100, h: 96, type: 'bookshelf' });
                spawnCoinArc(x + 124, groundY - 209, 5, 39, 30);
                maybeSpawnPowerup(x + 220, groundY - 205, 0.22);
                length = 430;
            } else if (kind === 'moving') {
                const pitW = 235 * gapScale;
                pits.push({ x: x + 8, w: pitW });
                const baseY = groundY - randRange(78, 114);
                platforms.push({ x: x + 76, y: baseY, w: 112, h: 20, type: 'moving', baseY, moveAmp: 34 + rule.enemy * 10, movePhase: Math.random() * 6 });
                platforms.push({ x: x + pitW - 12, y: groundY - 70, w: 105, h: 20, type: 'catwalk' });
                spawnCoinArc(x + 38, baseY - 70, 5, 40, 22);
                length = pitW + 220;
            } else if (kind === 'projectiles') {
                spawnTeacherGroup(x + 95, rule.enemy > 1.15 ? 3 : 2);
                platforms.push({ x: x + 190, y: groundY - 134, w: 158, h: 20, type: 'catwalk' });
                spawnCoinLine(x + 205, groundY - 172, 4, 38);
                projectiles.push({ x: x + 395, y: groundY - 55, w: 30, h: 14, vx: -300 * rule.enemy, rot: 0, kind: 'eraser' });
                projectiles.push({ x: x + 505, y: groundY - 28, w: 36, h: 8, vx: -345 * rule.enemy, rot: 0, kind: 'ruler' });
                length = 575;
            } else if (kind === 'stairs') {
                for (let i = 0; i < 4; i++) {
                    const h = 45 + i * 30;
                    platforms.push({ x: x + i * 92, y: groundY - h, w: 84, h: 18, type: 'catwalk' });
                    if (i < 3) spawnCoinLine(x + i * 92 + 24, groundY - h - 34, 2, 34);
                }
                maybeSpawnPowerup(x + 270, groundY - 190, 0.2);
                length = 430;
            } else if (kind === 'ceiling') {
                const zoneW = 365 + rule.gap * 30;
                gravityZones.push({ x: x + 12, w: zoneW, active: false });
                platforms.push({ x: x + 24, y: groundY - 48, w: 290, h: 22, type: 'gravityswitch' });
                platforms.push({ x: x + zoneW + 45, y: groundY - 100, w: 112, h: 20, type: 'catwalk' });
                spawnCoinLine(x + 70, 112, 6, 42);
                spawnTeacherGroup(x + zoneW + 192, Math.min(3, 1 + Math.floor(rule.enemy)));
                length = zoneW + 390;
            } else if (kind === 'coins') {
                spawnCoinArc(x + 20, groundY - 135, 8, 43, 65);
                platforms.push({ x: x + 185, y: groundY - 80, w: 88, h: 80, type: 'locker' });
                maybeSpawnPowerup(x + 310, groundY - 160, 0.32);
                length = 420;
            } else if (kind === 'classroom') {
                for (let i = 0; i < 4; i++) {
                    const h = 40 + (i % 2) * 34;
                    platforms.push({ x: x + 18 + i * 100, y: groundY - h, w: 78, h: 20, type: 'desk' });
                    spawnCoinLine(x + 35 + i * 100, groundY - h - 40, 2, 28);
                }
                spawnTeacherGroup(x + 155, 2);
                length = 540;
            } else if (kind === 'cafeteria') {
                platforms.push({ x: x + 20, y: groundY - 72, w: 132, h: 22, type: 'cafeteriaTable' });
                platforms.push({ x: x + 185, y: groundY - 126, w: 118, h: 22, type: 'cafeteriaTable' });
                platforms.push({ x: x + 345, y: groundY - 78, w: 132, h: 22, type: 'cafeteriaTable' });
                pits.push({ x: x + 156, w: 80 * gapScale });
                spawnCoinArc(x + 185, groundY - 186, 5, 36, 22);
                projectiles.push({ x: x + 520, y: groundY - 70, w: 28, h: 24, vx: -260 * rule.enemy, rot: 0, kind: 'apple' });
                length = 620;
            } else if (kind === 'science' || kind === 'lab') {
                platforms.push({ x: x + 18, y: groundY - 86, w: 126, h: 20, type: 'labBench' });
                platforms.push({ x: x + 195, y: groundY - 145, w: 112, h: 20, type: 'labBench' });
                platforms.push({ x: x + 355, y: groundY - 92, w: 130, h: 20, type: 'labBench' });
                pits.push({ x: x + 145, w: 92 * gapScale });
                for (let i = 0; i < 3; i++) projectiles.push({ x: x + 310 + i * 72, y: groundY - 65 - (i % 2) * 55, w: 20, h: 25, vx: -230 * rule.enemy, rot: Math.random() * 6, kind: 'bubble' });
                spawnCoinArc(x + 198, groundY - 207, 5, 37, 26);
                maybeSpawnPowerup(x + 420, groundY - 165, 0.28);
                length = 620;
            } else if (kind === 'music') {
                for (let i = 0; i < 5; i++) {
                    const h = 42 + (i % 3) * 38;
                    platforms.push({ x: x + 12 + i * 88, y: groundY - h, w: 72, h: 20, type: 'pianoKey', variant: i % 2 });
                    if (i % 2 === 0) spawnCoinArc(x + 20 + i * 88, groundY - h - 54, 3, 25, 18);
                }
                platforms.push({ x: x + 448, y: groundY - 152, w: 116, h: 20, type: 'musicStage' });
                length = 660;
            } else if (kind === 'courtyard') {
                for (let i = 0; i < 4; i++) {
                    const px = x + 15 + i * 135;
                    const h = 48 + (i % 2) * 28;
                    if (i < 3) pits.push({ x: px + 85, w: 50 * gapScale });
                    platforms.push({ x: px, y: groundY - h, w: 78, h, type: 'planter' });
                    spawnCoinLine(px + 12, groundY - h - 38, 3, 25);
                }
                spawnTeacherGroup(x + 380, 2);
                length = 635;
            } else if (kind === 'computer') {
                for (let i = 0; i < 4; i++) {
                    const h = 75 + ((i + 1) % 3) * 42;
                    platforms.push({ x: x + 12 + i * 112, y: groundY - h, w: 88, h: 20, type: 'server' });
                }
                pits.push({ x: x + 202, w: 95 * gapScale });
                projectiles.push({ x: x + 340, y: groundY - 102, w: 110, h: 12, vx: -300 * rule.enemy, rot: 0, kind: 'laser' });
                projectiles.push({ x: x + 500, y: groundY - 45, w: 110, h: 12, vx: -340 * rule.enemy, rot: 0, kind: 'laser' });
                spawnCoinArc(x + 240, groundY - 220, 5, 36, 22);
                length = 680;
            } else if (kind === 'art' || kind === 'paint') {
                const palette = ['#f43f5e','#f59e0b','#22c55e','#3b82f6','#a855f7'];
                for (let i = 0; i < 5; i++) {
                    const h = 40 + ((i * 3) % 4) * 31;
                    platforms.push({ x: x + 10 + i * 93, y: groundY - h, w: 74, h: 20, type: 'paintBlock', variant: i % palette.length, color: palette[i % palette.length] });
                    if (i < 4) spawnCoinLine(x + 28 + i * 93, groundY - h - 36, 2, 26);
                }
                maybeSpawnPowerup(x + 390, groundY - 190, 0.32);
                length = 600;
            } else if (kind === 'assembly') {
                platforms.push({ x: x + 16, y: groundY - 55, w: 116, h: 20, type: 'bench' });
                platforms.push({ x: x + 160, y: groundY - 88, w: 116, h: 20, type: 'bench' });
                platforms.push({ x: x + 304, y: groundY - 55, w: 116, h: 20, type: 'bench' });
                platforms.push({ x: x + 450, y: groundY - 130, w: 120, h: 20, type: 'musicStage' });
                spawnTeacherGroup(x + 190, 3);
                spawnCoinArc(x + 300, groundY - 184, 5, 35, 25);
                length = 650;
            } else if (kind === 'aquarium') {
                for (let i = 0; i < 4; i++) {
                    const h = 76 + (i % 2) * 56;
                    platforms.push({ x: x + 15 + i * 125, y: groundY - h, w: 95, h: 20, type: 'coral' });
                }
                pits.push({ x: x + 110, w: 50 * gapScale });
                pits.push({ x: x + 235, w: 54 * gapScale });
                for (let i = 0; i < 4; i++) projectiles.push({ x: x + 130 + i * 95, y: groundY - 45 - (i % 2) * 80, w: 16, h: 18, vx: -170 * rule.enemy, rot: 0, kind: 'bubble' });
                spawnCoinArc(x + 245, groundY - 220, 5, 38, 24);
                length = 650;
            } else if (kind === 'boss') {
                spawnTeacherGroup(x + 80, 4);
                platforms.push({ x: x + 18, y: groundY - 82, w: 92, h: 82, type: 'server' });
                platforms.push({ x: x + 178, y: groundY - 150, w: 124, h: 20, type: 'moving', baseY: groundY - 150, moveAmp: 42, movePhase: Math.random() * 6 });
                platforms.push({ x: x + 355, y: groundY - 102, w: 110, h: 20, type: 'paintBlock', color: '#f97316', variant: 0 });
                pits.push({ x: x + 298, w: 115 * gapScale });
                projectiles.push({ x: x + 490, y: groundY - 118, w: 36, h: 18, vx: -390 * rule.enemy, rot: 0, kind: 'eraser' });
                spawnCoinArc(x + 188, groundY - 215, 6, 38, 24);
                length = 720;
            } else {
                // Combinatie-obstakel: een lage sprong, patrouille en bewegend
                // platform houden het klassieke rennen/springen/dashen centraal.
                const pitW = 135 * gapScale;
                pits.push({ x: x + 210, w: pitW });
                platforms.push({ x: x + 25, y: groundY - 80, w: 90, h: 80, type: 'locker' });
                platforms.push({ x: x + 220, y: groundY - 122, w: 96, h: 18, type: 'moving', baseY: groundY - 122, moveAmp: 24, movePhase: Math.random() * 6 });
                spawnTeacherGroup(x + 390, Math.min(3, 1 + Math.floor(rule.enemy)));
                spawnCoinArc(x + 220, groundY - 175, 5, 37, 26);
                length = 565;
            }

            nextChunkX = x + length + randRange(55, 95);
            if (campaignChunkIndex >= level.layout.length) campaignEndX = nextChunkX + 430;
        }

        function spawnTeacherGroup(startX, count) {
            const classicTitles = ['Wiskunde', 'Geschiedenis', 'Biologie', 'Nederlands', 'Gym', 'Natuurkunde', 'Engels', 'Aardrijkskunde'];
            const classicColors = ['#7c3aed', '#0d9488', '#be123c', '#b45309', '#4338ca', '#0f766e'];
            const titles = gameMode === 'normal'
                ? [...classicTitles, 'Muziek', 'Techniek', 'Frans', 'Mentor', 'Conrector', 'Rector', 'Kunst', 'Scheikunde']
                : classicTitles;
            const colors = gameMode === 'normal'
                ? [...classicColors, '#9333ea', '#0891b2', '#ea580c', '#4f46e5', '#b91c1c', '#0f172a']
                : classicColors;
            for (let i = 0; i < count; i++) {
                const bx = startX + i * randRange(54, 66);
                teacherGroups.push({
                    x: bx,
                    y: groundY - 68,
                    w: 40,
                    h: 68,
                    baseX: bx,
                    patrolRange: randRange(22, 42),
                    patrolSpeed: randRange(2.4, 3.8),
                    phase: Math.random() * Math.PI * 2,
                    stunnedTimer: 0,
                    shirtColor: colors[(i + randInt(0, colors.length - 1)) % colors.length],
                    subject: titles[randInt(0, titles.length - 1)]
                });
            }
        }

        // ==========================================
        // 7. SPELER ACTIES (SPRINGEN, DASH, BUKKEN)
        // ==========================================
        function triggerJump() {
            if (gameState !== 'PLAYING') return;
            sfx.init();

            if (player.grounded || player.jumpsLeft > 0) {
                const isDouble = !player.grounded;
                const jumpBoost = player.superJumpTimer > 0 ? 1.32 : 1;
                const direction = player.gravityInverted ? 1 : -1;
                player.vy = direction * player.jumpPower * jumpBoost * (isDouble ? 0.92 : 1);
                player.grounded = false;
                player.jumpsLeft--;
                player.squashX = 0.76;
                player.squashY = 1.28;
                sfx.playJump(isDouble);

                spawnBurstParticles(player.x + player.w / 2, player.y + player.h, isDouble ? '#38bdf8' : '#e2e8f0', 10);
            }
        }

        function triggerDash() {
            if (gameState !== 'PLAYING') return;
            sfx.init();

            if (player.dashCooldown <= 0 && player.dashTimer <= 0) {
                const dashUpgrade = saveData.upgrades.dash;
                player.dashTimer = 0.24;
                player.dashCooldown = Math.max(0.85, 1.85 - dashUpgrade * 0.32);
                player.vy = 0;
                player.squashX = 1.38;
                player.squashY = 0.70;
                sfx.playDash();
                spawnBurstParticles(player.x + player.w / 2, player.y + player.h / 2, '#22d3ee', 14);
                addFloatingText(player.x + player.w / 2, player.y - 14, '⚡ DASH!', '#22d3ee');
            }
        }

        function setDucking(shouldDuck) {
            if (gameState !== 'PLAYING') return;
            if (shouldDuck && !player.isDucking) {
                player.isDucking = true;
                const bottom = player.y + player.h;
                player.h = player.duckH;
                player.y = bottom - player.h;
                player.squashX = 1.24;
                player.squashY = 0.76;
            } else if (!shouldDuck && player.isDucking) {
                player.isDucking = false;
                const bottom = player.y + player.h;
                player.h = player.normalH;
                player.y = bottom - player.h;
                player.squashX = 0.86;
                player.squashY = 1.16;
            }
        }

        // ==========================================
        // 8. PARTIKELS & ZWEVENDE TEKST
        // ==========================================
        function spawnBurstParticles(x, y, color, count = 12) {
            for (let i = 0; i < count; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 70 + Math.random() * 210;
                particles.push({
                    x,
                    y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 60,
                    size: 3 + Math.random() * 5,
                    color,
                    life: 0.35 + Math.random() * 0.25,
                    maxLife: 0.6
                });
            }
        }

        function addFloatingText(x, y, text, color = '#fbbf24') {
            floatingTexts.push({
                x,
                y,
                text,
                color,
                life: 0.95
            });
        }

        // ==========================================
        // 9. GAME UPDATE LOOP (ECHTE FYSICA, ACHTERVOLGERS & CONCIËRGE)
        // ==========================================
        function update(dt) {
            if (gameState !== 'PLAYING') return;

            if (player.dashTimer > 0) player.dashTimer -= dt;
            if (player.dashCooldown > 0) player.dashCooldown -= dt;
            if (player.invulnTimer > 0) player.invulnTimer -= dt;
            if (player.boostTimer > 0) player.boostTimer -= dt;
            if (player.superJumpTimer > 0) player.superJumpTimer -= dt;
            if (player.magnetTimer > 0) player.magnetTimer -= dt;
            if (player.slowEnemiesTimer > 0) player.slowEnemiesTimer -= dt;
            if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);

            player.squashX += (1 - player.squashX) * Math.min(1, dt * 14);
            player.squashY += (1 - player.squashY) * Math.min(1, dt * 14);

            // 1. SPELER HORIZONTALE BEWEGING
            const modeSpeed = gameMode === 'normal' && currentCampaignLevel ? CAMPAIGN_DIFFICULTY[currentCampaignLevel.difficulty].speed : 1;
            const autoRunBase = (335 + Math.min(210, distanceMeters * 0.22)) * modeSpeed;
            let targetVx = autoRunBase;

            if (keys.right && !keys.left) {
                targetVx = autoRunBase + 165;
            } else if (keys.left && !keys.right) {
                targetVx = -180;
            }

            if (player.boostTimer > 0) targetVx += 155;
            if (player.dashTimer > 0) targetVx = autoRunBase + 460;

            player.vx += (targetVx - player.vx) * Math.min(1, dt * 14);
            player.x += player.vx * dt;

            distanceMeters = Math.max(distanceMeters, Math.floor((player.x - startWorldX) / 24));

            // 2. MIJLPALEN VOOR EXTRA DOCENTEN & DE GROTE CONCIËRGE!
            if (!spawnedMilestones.teacher2 && distanceMeters >= (gameMode === 'normal' ? 25 : 35)) {
                spawnedMilestones.teacher2 = true;
                chasers.push(createChaser({
                    x: player.x - 360,
                    w: 44,
                    h: 74,
                    name: 'Mevrouw De Vries',
                    role: 'teacher',
                    shirtColor: '#7c3aed',
                    speedMult: 1.03,
                    jumpPower: 745,
                    preferredOffset: -36
                }));
                showReinforcementAlert('😡 EXTRA DOCENT IN DE ACHTERVOLGING!', 'Mevrouw De Vries rent nu ook achter je aan!');
            }

            if (!spawnedMilestones.janitor && distanceMeters >= (gameMode === 'normal' ? 55 : 65)) {
                spawnedMilestones.janitor = true;
                chasers.push(createChaser({
                    x: player.x - 410,
                    w: 62,
                    h: 98, // Veel groter!
                    name: saveData.janitorName,
                    role: 'janitor',
                    shirtColor: '#1d4ed8',
                    speedMult: 1.09, // Sneller dan docenten!
                    jumpPower: 830,  // Springt hoger!
                    preferredOffset: 18
                }));
                showReinforcementAlert(`🧹 ${saveData.janitorName.toUpperCase()} DOET MEE!`, 'Pas op: hij is groter, sneller én springt hoger!', true);
            }

            if (!spawnedMilestones.teacher3 && distanceMeters >= (gameMode === 'normal' ? 88 : 115)) {
                spawnedMilestones.teacher3 = true;
                chasers.push(createChaser({
                    x: player.x - 430,
                    w: 46,
                    h: 76,
                    name: 'Meneer Bakker (Gym)',
                    role: 'teacher',
                    shirtColor: '#059669',
                    speedMult: 1.06,
                    jumpPower: 775,
                    preferredOffset: -64
                }));
                showReinforcementAlert('🏃‍♂️ DE GYMDOCENT SPRINT MEE!', 'Nu zitten er 4 achtervolgers op je hielen!');
            }

            if (!spawnedMilestones.teacher4 && distanceMeters >= (gameMode === 'normal' ? 126 : 180)) {
                spawnedMilestones.teacher4 = true;
                chasers.push(createChaser({
                    x: player.x - 450,
                    w: 48,
                    h: 78,
                    name: 'De Rector',
                    role: 'teacher',
                    shirtColor: '#1e293b',
                    speedMult: 1.08,
                    jumpPower: 790,
                    preferredOffset: -92
                }));
                showReinforcementAlert('👔 DE RECTOR ZELF IS WOEDEND!', 'De hele schoolleiding zit nu achter je aan!');
            }

            // 3. ZWAARTEKRACHT SPELER. In de paarse zwaartekrachtzones loopt
            // de speler tijdelijk langs het plafond; buiten de zone valt alles
            // direct terug naar de gewone zwaartekracht.
            const worldGravity = 1780;
            const invertedNext = gameMode === 'normal' && gravityZones.some((zone) => zone.active && player.x + player.w * 0.5 >= zone.x && player.x + player.w * 0.5 <= zone.x + zone.w);
            if (invertedNext !== player.gravityInverted) {
                player.gravityInverted = invertedNext;
                if (invertedNext) {
                    player.vy = -Math.max(180, Math.abs(player.vy));
                    addFloatingText(player.x + player.w / 2, player.y - 18, '🧲 PLAFONDLOOP!', '#a78bfa');
                } else if (player.y < groundY - player.h) {
                    player.vy = Math.max(110, Math.abs(player.vy) * 0.35);
                    addFloatingText(player.x + player.w / 2, player.y - 18, '⬇️ NORMAAL TERUG', '#67e8f9');
                }
            }
            const playerGravity = player.gravityInverted ? -worldGravity : worldGravity;
            const prevBottom = player.y + player.h;
            if (player.dashTimer <= 0) {
                player.vy += playerGravity * dt;
                player.y += player.vy * dt;
            }
            const newBottom = player.y + player.h;

            player.animFrame += dt * (Math.abs(player.vx) * 0.038 + 4);
            if (Math.random() < 0.65 || player.dashTimer > 0 || player.boostTimer > 0) {
                const outfit = getEquippedOutfit();
                player.trail.push({
                    x: player.x + player.w * 0.35,
                    y: player.y + player.h * 0.5,
                    r: player.dashTimer > 0 ? 15 : 9,
                    color: player.boostTimer > 0 ? 'rgba(251, 191, 36, 0.7)' : outfit.trail,
                    life: 0.26
                });
            }
            player.trail.forEach(t => t.life -= dt);
            player.trail = player.trail.filter(t => t.life > 0);

            const leftmostChaserX = chasers.reduce((min, c) => Math.min(min, c.x), player.x - 400);

            // 4. PLATFORMS UPDATEN & LANDEN
            player.grounded = false;
            for (let i = platforms.length - 1; i >= 0; i--) {
                const p = platforms[i];
                if (p.type === 'moving') {
                    p.movePhase += dt * 2.5;
                    p.y = p.baseY + Math.sin(p.movePhase) * p.moveAmp;
                }

                const horizontalOverlap = (player.x + player.w - 6 > p.x) && (player.x + 6 < p.x + p.w);
                if (player.vy >= 0 && horizontalOverlap && prevBottom <= p.y + 16 && newBottom >= p.y) {
                    if (p.type === 'gravityswitch' && gameMode === 'normal') {
                        player.y = p.y - player.h;
                        player.vy = -260;
                        player.gravityInverted = true;
                        const zone = gravityZones.find((entry) => player.x + player.w * 0.5 >= entry.x && player.x + player.w * 0.5 <= entry.x + entry.w);
                        if (zone) zone.active = true;
                        player.grounded = false;
                        player.jumpsLeft = 2;
                        sfx.playBounce();
                        spawnBurstParticles(player.x + player.w / 2, p.y, '#a78bfa', 18);
                        addFloatingText(player.x + player.w / 2, p.y - 22, '🧲 ZWAARTEKRACHT OM!', '#c4b5fd');
                    } else if (p.type === 'gymmat') {
                        player.y = p.y - player.h;
                        player.vy = -(player.jumpPower * 1.48);
                        player.grounded = false;
                        player.jumpsLeft = 2;
                        player.squashX = 0.7;
                        player.squashY = 1.38;
                        sfx.playBounce();
                        spawnBurstParticles(player.x + player.w / 2, p.y, '#38bdf8', 16);
                        addFloatingText(player.x + player.w / 2, p.y - 20, 'BOING! 🚀', '#38bdf8');
                    } else {
                        player.y = p.y - player.h;
                        player.vy = 0;
                        player.grounded = true;
                        player.jumpsLeft = 2;
                    }
                }

                if (p.x + p.w < leftmostChaserX - 600) {
                    platforms.splice(i, 1);
                }
            }

            if (player.gravityInverted && player.y <= 28) {
                player.y = 28;
                player.vy = 0;
                player.grounded = true;
                player.jumpsLeft = 2;
            }

            // 5. VLOER & TRAPGATEN (PITS)
            let playerOverPit = false;
            for (let i = pits.length - 1; i >= 0; i--) {
                const pit = pits[i];
                const playerCenter = player.x + player.w * 0.5;
                if (playerCenter > pit.x + 12 && playerCenter < pit.x + pit.w - 12) {
                    playerOverPit = true;
                }
                if (pit.x + pit.w < leftmostChaserX - 600) {
                    pits.splice(i, 1);
                }
            }

            if (!player.gravityInverted && !playerOverPit && player.y + player.h >= groundY && player.vy >= 0) {
                player.y = groundY - player.h;
                player.vy = 0;
                player.grounded = true;
                player.jumpsLeft = 2;
            }

            if (player.y > height + 35) {
                triggerGameOver('Je bent uitgegleden in een open trapgat!', saveData.teacherName);
                return;
            }

            // 6. ALLE ACHTERVOLGERS UPDATEN (DOCENTEN + GROTE SNELLE CONCIËRGE!)
            let closestGap = Infinity;

            for (const c of chasers) {
                const isJanitor = c.role === 'janitor';
                const targetPlayerX = player.x + c.preferredOffset;
                const distGap = targetPlayerX - c.x;

                // Bereken snelheid: de Conciërge is sneller en trekt harde sprints!
                let speed = autoRunBase * c.speedMult;
                if (distGap > 500) {
                    speed = autoRunBase * c.speedMult + (isJanitor ? 245 : 205);
                } else if (distGap > 280) {
                    speed = autoRunBase * c.speedMult + (isJanitor ? 95 : 60);
                } else if (distGap < 180) {
                    speed = Math.max(autoRunBase * (isJanitor ? 1.03 : 0.96), isJanitor ? 360 : 325);
                }
                if (gameMode === 'normal' && currentCampaignLevel) speed *= CAMPAIGN_DIFFICULTY[currentCampaignLevel.difficulty].enemy;
                if (player.slowEnemiesTimer > 0) speed *= 0.58;

                if (player.x < c.x - 20) {
                    c.vx = -speed;
                } else {
                    c.vx = speed;
                }

                c.x += c.vx * dt;
                c.animFrame += dt * (isJanitor ? 17 : 15);
                if (c.jumpCooldown > 0) c.jumpCooldown -= dt;

                // Spring over trapgaten heen
                let nearPit = false;
                for (const pit of pits) {
                    if (c.x + c.w + 50 >= pit.x && c.x <= pit.x + pit.w) {
                        nearPit = true;
                        break;
                    }
                }

                // Spring omhoog als de speler op een hoger platform staat
                const playerIsHigher = (player.y + player.h) < (c.y + c.h - 32);
                const closeHorizontally = Math.abs(player.x - c.x) < (isJanitor ? 270 : 225);

                if (c.grounded && c.jumpCooldown <= 0 && (nearPit || (playerIsHigher && closeHorizontally))) {
                    c.vy = -c.jumpPower;
                    c.grounded = false;
                    c.jumpCooldown = isJanitor ? 0.45 : 0.58;
                }

                const prevBot = c.y + c.h;
                c.vy += worldGravity * dt;
                c.y += c.vy * dt;
                const newBot = c.y + c.h;
                c.grounded = false;

                for (const p of platforms) {
                    const overlapX = (c.x + c.w - 4 > p.x) && (c.x + 4 < p.x + p.w);
                    if (c.vy >= 0 && overlapX && prevBot <= p.y + 18 && newBot >= p.y) {
                        c.y = p.y - c.h;
                        c.vy = 0;
                        c.grounded = true;
                    }
                }

                if (c.y + c.h >= groundY && c.vy >= 0) {
                    if (!c.grounded && isJanitor && Math.abs(player.x - c.x) < 420) {
                        screenShake = Math.max(screenShake, 5); // Zware landing van de Conciërge!
                    }
                    c.y = groundY - c.h;
                    c.vy = 0;
                    c.grounded = true;
                }

                const actualGap = Math.max(0, player.x - c.x);
                if (actualGap < closestGap) {
                    closestGap = actualGap;
                }

                // ECHTE HITBOX CONTROLE: ACHTERVOLGER PAKT SPELER!
                if (player.dashTimer <= 0 && player.invulnTimer <= 0 && rectsOverlap(player, c, 4)) {
                    if (player.shield) {
                        player.shield = false;
                        player.invulnTimer = 1.6;
                        // Duw alle achtervolgers een stukje terug
                        chasers.forEach(ch => ch.x -= 210);
                        sfx.playHit();
                        screenShake = 11;
                        spawnBurstParticles(player.x + player.w / 2, player.y + player.h / 2, '#38bdf8', 20);
                        addFloatingText(player.x + player.w / 2, player.y - 22, '📄 DOKTERSBRIEFJE REDDE JE!', '#38bdf8');
                        break;
                    } else {
                        const catchMsg = isJanitor
                            ? `${c.name} heeft je met zijn grote handen in je nek gegrepen!`
                            : `${c.name} heeft je te pakken gekregen!`;
                        triggerGameOver(catchMsg, c.name);
                        return;
                    }
                }
            }

            // 7. WERELD GENEREREN VOORUIT
            ensureBackgroundLockers(player.x + width + 1200);
            if (lockersBg.length && lockersBg[0].x < leftmostChaserX - 800) {
                lockersBg.shift();
            }

            while (nextChunkX < player.x + width + 1400 && canGenerateMoreChunks()) {
                generateNextChunk();
            }
            gravityZones = gravityZones.filter((zone) => zone.x + zone.w > leftmostChaserX - 600);
            if (gameMode === 'normal' && campaignEndX > 0 && player.x >= campaignEndX) {
                completeCampaignLevel();
                return;
            }

            // 8. MUNTEN & MAGNEET
            const magnetRadius = 45 + saveData.upgrades.magnet * 80 + (player.magnetTimer > 0 ? 260 : 0);
            for (let i = coins.length - 1; i >= 0; i--) {
                const c = coins[i];
                c.phase += dt * 7;

                const px = player.x + player.w / 2;
                const py = player.y + player.h / 2;
                const dist = Math.hypot(px - c.x, py - c.y);

                if (dist < magnetRadius) {
                    const pullSpeed = 580 * dt;
                    c.x += ((px - c.x) / Math.max(1, dist)) * pullSpeed;
                    c.y += ((py - c.y) / Math.max(1, dist)) * pullSpeed;
                }

                if (dist < player.w * 0.65 + c.r) {
                    runCoins++;
                    saveData.coins++;
                    sfx.playCoin();
                    spawnBurstParticles(c.x, c.y, '#fbbf24', 7);
                    coins.splice(i, 1);
                    continue;
                }

                if (c.x < leftmostChaserX - 500) {
                    coins.splice(i, 1);
                }
            }

            // 9. POWER-UPS
            for (let i = powerups.length - 1; i >= 0; i--) {
                const pu = powerups[i];
                pu.phase += dt * 5;

                const px = player.x + player.w / 2;
                const py = player.y + player.h / 2;
                if (Math.hypot(px - pu.x, py - pu.y) < 42) {
                    sfx.playPowerup();
                    if (pu.type === 'shield') {
                        player.shield = true;
                        addFloatingText(pu.x, pu.y - 15, '📄 DOKTERSBRIEFJE!', '#38bdf8');
                    } else if (pu.type === 'boost') {
                        player.boostTimer = 4.2;
                        addFloatingText(pu.x, pu.y - 15, '⚡ CAFEÏNE BOOST!', '#fbbf24');
                    } else if (pu.type === 'spring') {
                        player.superJumpTimer = 8;
                        addFloatingText(pu.x, pu.y - 15, '🌀 SPRINGVEREN!', '#e879f9');
                    } else if (pu.type === 'hallpass') {
                        player.invulnTimer = Math.max(player.invulnTimer, 5);
                        addFloatingText(pu.x, pu.y - 15, '🎟️ VRIJSTELLING!', '#67e8f9');
                    } else if (pu.type === 'decoy') {
                        chasers.forEach((chaser) => { chaser.x -= 280; });
                        teacherGroups.forEach((teacher) => { teacher.stunnedTimer = Math.max(teacher.stunnedTimer, 2.4); });
                        addFloatingText(pu.x, pu.y - 15, '🎭 LOKVOGEL!', '#f0abfc');
                    } else if (pu.type === 'magnet') {
                        player.magnetTimer = 8;
                        addFloatingText(pu.x, pu.y - 15, '🧲 MAGNEET AAN!', '#c4b5fd');
                    } else if (pu.type === 'slow') {
                        player.slowEnemiesTimer = 6;
                        addFloatingText(pu.x, pu.y - 15, '⏳ BELPAUZE!', '#67e8f9');
                    }
                    spawnBurstParticles(pu.x, pu.y, '#38bdf8', 14);
                    powerups.splice(i, 1);
                    continue;
                }

                if (pu.x < leftmostChaserX - 500) powerups.splice(i, 1);
            }

            // 10. GROEPEN DOCENTEN OP DE ROUTE
            for (let i = teacherGroups.length - 1; i >= 0; i--) {
                const tg = teacherGroups[i];
                tg.phase += dt * tg.patrolSpeed * (player.slowEnemiesTimer > 0 ? 0.42 : 1);

                if (tg.stunnedTimer > 0) {
                    tg.stunnedTimer -= dt;
                } else {
                    tg.x = tg.baseX + Math.sin(tg.phase) * tg.patrolRange;
                }

                if (tg.stunnedTimer <= 0 && rectsOverlap(player, tg, 3)) {
                    const isStomping = (player.vy > 0 && prevBottom <= tg.y + 22) || player.dashTimer > 0;
                    if (isStomping) {
                        tg.stunnedTimer = 4.5;
                        if (player.dashTimer <= 0) {
                            player.vy = -player.jumpPower * 0.88;
                            player.jumpsLeft = 2;
                        }
                        runStomps++;
                        runCoins += 3;
                        saveData.coins += 3;
                        sfx.playStomp();
                        screenShake = 6;
                        spawnBurstParticles(tg.x + tg.w / 2, tg.y, '#fbbf24', 15);
                        addFloatingText(tg.x + tg.w / 2, tg.y - 20, '👟 KOPSTOOT! +3 🪙', '#34d399');
                    } else {
                        handlePlayerDamage(`Docent ${tg.subject} heeft je tegengehouden!`, `Docent ${tg.subject}`);
                        if (gameState === 'GAMEOVER') return;
                    }
                }

                if (tg.baseX < leftmostChaserX - 500) {
                    teacherGroups.splice(i, 1);
                }
            }

            // 11. VLIEGENDE BORDWISSERS & LINIALEN
            nextProjectileTimer -= dt;
            if (nextProjectileTimer <= 0) {
                const highThrow = Math.random() < 0.55;
                projectiles.push({
                    x: player.x + width + 120,
                    y: highThrow ? groundY - 56 : groundY - 26,
                    w: 30,
                    h: 14,
                    vx: -(240 + Math.random() * 140),
                    rot: 0,
                    kind: highThrow ? 'eraser' : 'ruler'
                });
                nextProjectileTimer = Math.max(1.25, randRange(1.8, 3.1) - distanceMeters * 0.0012);
            }

            for (let i = projectiles.length - 1; i >= 0; i--) {
                const pr = projectiles[i];
                pr.x += pr.vx * dt * (player.slowEnemiesTimer > 0 ? 0.55 : 1);
                pr.rot += dt * 11;

                if (rectsOverlap(player, pr, 2)) {
                    if (player.dashTimer > 0) {
                        spawnBurstParticles(pr.x, pr.y, '#22d3ee', 10);
                        projectiles.splice(i, 1);
                        continue;
                    }
                    projectiles.splice(i, 1);
                    handlePlayerDamage('Geraakt door een vliegende bordwisser!', saveData.teacherName);
                    if (gameState === 'GAMEOVER') return;
                    continue;
                }

                if (pr.x < leftmostChaserX - 400) projectiles.splice(i, 1);
            }

            // 12. SNELLE, RESPONSIEVE CAMERA MET LOOK-AHEAD & DYNAMISCHE ZOOM
            const dangerZoomOut = closestGap < 350 ? (1 - closestGap / 350) * 0.09 : 0;
            const heightZoomOut = player.y < groundY - 180 ? Math.min(0.08, ((groundY - 180) - player.y) / 1400) : 0;
            const targetZoom = 1.0 - dangerZoomOut - heightZoomOut;
            camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 8);

            let targetLookAhead = width * 0.22;
            if (keys.left && !keys.right) {
                targetLookAhead = width * 0.04;
            } else if (player.dashTimer > 0 || player.boostTimer > 0 || keys.right) {
                targetLookAhead = width * 0.30;
            }
            camera.lookAheadX += (targetLookAhead - camera.lookAheadX) * Math.min(1, dt * 9);

            const targetCamX = (player.x + player.w * 0.5 + camera.lookAheadX) - (width * 0.5) / camera.zoom;
            camera.x += (targetCamX - camera.x) * Math.min(1, dt * 16);

            const targetCamY = Math.min(0, (player.y - (groundY - 220)) * 0.45);
            camera.y += (targetCamY - camera.y) * Math.min(1, dt * 10);

            // Partikels & zwevende teksten
            for (let i = particles.length - 1; i >= 0; i--) {
                const pt = particles[i];
                pt.x += pt.vx * dt;
                pt.y += pt.vy * dt;
                pt.vy += 450 * dt;
                pt.life -= dt;
                if (pt.life <= 0) particles.splice(i, 1);
            }

            for (let i = floatingTexts.length - 1; i >= 0; i--) {
                const ft = floatingTexts[i];
                ft.y -= 48 * dt;
                ft.life -= dt;
                if (ft.life <= 0) floatingTexts.splice(i, 1);
            }

            updateHUD(closestGap);
        }

        function rectsOverlap(a, b, pad = 3) {
            return (
                a.x + pad < b.x + b.w - pad &&
                a.x + a.w - pad > b.x + pad &&
                a.y + pad < b.y + b.h - pad &&
                a.y + a.h - pad > b.y + pad
            );
        }

        function handlePlayerDamage(reasonText, culpritName) {
            if (player.invulnTimer > 0 || player.dashTimer > 0) return;

            if (player.shield) {
                player.shield = false;
                player.invulnTimer = 1.4;
                sfx.playHit();
                screenShake = 8;
                spawnBurstParticles(player.x + player.w / 2, player.y + player.h / 2, '#38bdf8', 18);
                addFloatingText(player.x + player.w / 2, player.y - 20, '📄 DOKTERSBRIEFJE GEBRUIKT!', '#38bdf8');
                return;
            }

            player.lives--;
            player.invulnTimer = 1.35;
            player.vx *= 0.35;
            screenShake = 12;
            sfx.playHit();
            spawnBurstParticles(player.x + player.w / 2, player.y + player.h / 2, '#ef4444', 18);
            addFloatingText(player.x + player.w / 2, player.y - 22, '💥 GESTRUIKELD! -1 ❤️', '#ef4444');

            if (player.lives <= 0) {
                triggerGameOver(reasonText, culpritName);
            }
        }

        function triggerGameOver(reasonText, culpritName = saveData.teacherName) {
            if (gameState === 'GAMEOVER') return;
            gameState = 'GAMEOVER';
            sfx.playDeathSound();

            const finalDist = Math.floor(distanceMeters);
            let isNewRecord = false;
            if (finalDist > saveData.highscore) {
                saveData.highscore = finalDist;
                isNewRecord = true;
            }
            persistSaveData();

            document.getElementById('hud').classList.add('hidden');
            document.getElementById('mobileControls').classList.add('hidden');
            document.getElementById('reinforcementBanner').classList.add('hidden');
            document.getElementById('dangerVignette').style.opacity = '0';
            document.getElementById('gameOverScreen').classList.remove('hidden');

            document.getElementById('caughtByText').textContent = `${reasonText} (${culpritName} doet de deur op slot!)`;
            document.getElementById('punishmentText').textContent = `"${PUNISHMENTS[Math.floor(Math.random() * PUNISHMENTS.length)]}"`;
            document.getElementById('finalDistance').textContent = `${finalDist} m`;
            document.getElementById('finalCoinsEarned').textContent = `+${runCoins}`;
            document.getElementById('finalStomps').textContent = `${runStomps}x`;
            document.getElementById('finalHighscore').textContent = `${saveData.highscore} m`;
            document.getElementById('gameOverTotalCoins').textContent = saveData.coins;

            const newRecBadge = document.getElementById('newRecordBadge');
            if (isNewRecord && finalDist > 0) {
                newRecBadge.classList.remove('hidden');
            } else {
                newRecBadge.classList.add('hidden');
            }

            updateAllCoinAndMetaUI();
        }

        // ==========================================
        // 10. 2.5D RENDERING ENGINE (MET CONCIËRGE & HORDE)
        // ==========================================
        function draw25DBox(x, y, w, h, frontColor, topColor, sideColor) {
            ctx.fillStyle = topColor;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + DEPTH_X, y + DEPTH_Y);
            ctx.lineTo(x + w + DEPTH_X, y + DEPTH_Y);
            ctx.lineTo(x + w, y);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = sideColor;
            ctx.beginPath();
            ctx.moveTo(x + w, y);
            ctx.lineTo(x + w + DEPTH_X, y + DEPTH_Y);
            ctx.lineTo(x + w + DEPTH_X, y + h + DEPTH_Y);
            ctx.lineTo(x + w, y + h);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = frontColor;
            ctx.fillRect(x, y, w, h);

            ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x, y, w, h);
        }

        function drawCampaignFloor(viewLeft, viewRight) {
            if (gameMode !== 'normal' || !currentCampaignLevel) return;
            const style = CAMPAIGN_FLOOR_STYLES.indexOf(currentCampaignLevel.floorStyle);
            const palette = currentCampaignLevel.colors;
            const cell = 72;
            const first = Math.floor(viewLeft / cell) * cell;
            const rows = Math.ceil((height - groundY) / 54) + 1;
            ctx.save(); ctx.lineWidth = 2;
            for (let x = first; x < viewRight; x += cell) {
                const col = Math.floor(x / cell);
                for (let row = 0; row < rows; row++) {
                    const y = groundY + 8 + row * 54;
                    const color = ((col + row) % 2) ? palette[3] : palette[4];
                    ctx.globalAlpha = .19;
                    ctx.fillStyle = color;
                    if ([1,3,8,9,10,13,17].includes(style)) ctx.fillRect(x, y, cell - 2, 48);
                    ctx.globalAlpha = .5; ctx.strokeStyle = color;
                    switch (style) {
                        case 0: // eiken planken
                            ctx.strokeRect(x, y, cell - 2, 48); ctx.beginPath(); ctx.moveTo(x + 8, y + 16); ctx.lineTo(x + 58, y + 16); ctx.moveTo(x + 18, y + 34); ctx.lineTo(x + 66, y + 34); ctx.stroke(); break;
                        case 1: // regenboog dambord
                            ctx.globalAlpha = .48; ctx.fillStyle = ['#fb7185','#f59e0b','#4ade80','#38bdf8','#c084fc'][Math.abs(col + row) % 5]; ctx.fillRect(x, y, cell - 2, 48); ctx.strokeRect(x, y, cell - 2, 48); break;
                        case 2: // bibliotheek mozaiek
                            ctx.strokeRect(x, y, cell - 2, 48); ctx.fillStyle = color; for (let b = 0; b < 3; b++) ctx.fillRect(x + 9 + b * 18, y + 12 + (b % 2) * 5, 12, 23); break;
                        case 3: // basketbalvloer
                            ctx.strokeRect(x, y, cell - 2, 48); ctx.strokeStyle = '#f8fafc'; ctx.globalAlpha = .5; ctx.beginPath(); ctx.moveTo(x + 5, y + 24); ctx.lineTo(x + 67, y + 24); ctx.arc(x + 36, y + 24, 15, 0, Math.PI * 2); ctx.stroke(); break;
                        case 4: // printplaat
                            ctx.beginPath(); ctx.moveTo(x + 8, y + 40); ctx.lineTo(x + 8, y + 22); ctx.lineTo(x + 33, y + 22); ctx.lineTo(x + 33, y + 8); ctx.moveTo(x + 42, y + 42); ctx.lineTo(x + 42, y + 30); ctx.lineTo(x + 64, y + 30); ctx.stroke(); ctx.fillStyle = '#a7f3d0'; ctx.beginPath(); ctx.arc(x + 33, y + 22, 3, 0, Math.PI * 2); ctx.arc(x + 42, y + 30, 3, 0, Math.PI * 2); ctx.fill(); break;
                        case 5: // verfdruppels
                            ctx.fillStyle = ['#f43f5e','#f59e0b','#22c55e','#3b82f6','#a855f7'][Math.abs(col * 3 + row) % 5]; ctx.globalAlpha = .42; for (let d = 0; d < 5; d++) { ctx.beginPath(); ctx.arc(x + 12 + ((d * 17 + col * 3) % 52), y + 8 + ((d * 11 + row * 7) % 34), 3 + d % 3, 0, Math.PI * 2); ctx.fill(); } break;
                        case 6: // geometrische mozaiek
                            ctx.beginPath(); ctx.moveTo(x + 36, y + 4); ctx.lineTo(x + 66, y + 24); ctx.lineTo(x + 36, y + 44); ctx.lineTo(x + 6, y + 24); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + 36, y + 4); ctx.lineTo(x + 36, y + 44); ctx.moveTo(x + 6, y + 24); ctx.lineTo(x + 66, y + 24); ctx.stroke(); break;
                        case 7: case 11: case 16: // sterrenbeelden / runen
                            ctx.beginPath(); ctx.arc(x + 36, y + 24, 17, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.globalAlpha = .72; ctx.beginPath(); ctx.arc(x + 36, y + 24, style === 16 ? 4 : 2.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x + 12, y + 9, 2, 0, Math.PI * 2); ctx.arc(x + 59, y + 38, 2, 0, Math.PI * 2); ctx.fill(); break;
                        case 8: // gevarensarering
                            ctx.strokeRect(x, y, cell - 2, 48); ctx.globalAlpha = .55; ctx.beginPath(); for (let k = -35; k < 80; k += 18) { ctx.moveTo(x + k, y + 48); ctx.lineTo(x + k + 24, y); } ctx.stroke(); break;
                        case 9: // kluisjesfront
                            ctx.strokeRect(x, y, cell - 2, 48); ctx.beginPath(); ctx.moveTo(x + 36, y); ctx.lineTo(x + 36, y + 48); ctx.stroke(); ctx.fillStyle = '#fef08a'; ctx.fillRect(x + 28, y + 22, 3, 7); break;
                        case 10: // marmeraders
                            ctx.strokeRect(x, y, cell - 2, 48); ctx.beginPath(); ctx.moveTo(x + 4, y + 42); ctx.lineTo(x + 25, y + 32); ctx.lineTo(x + 34, y + 18); ctx.lineTo(x + 66, y + 4); ctx.stroke(); break;
                        case 12: // bliksemscheuren
                            ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 44, y + 3); ctx.lineTo(x + 28, y + 19); ctx.lineTo(x + 42, y + 25); ctx.lineTo(x + 21, y + 47); ctx.stroke(); break;
                        case 13: // ijsplaten
                            ctx.strokeRect(x, y, cell - 2, 48); ctx.beginPath(); ctx.moveTo(x + 36, y + 24); ctx.lineTo(x + 18, y + 8); ctx.moveTo(x + 36, y + 24); ctx.lineTo(x + 57, y + 6); ctx.moveTo(x + 36, y + 24); ctx.lineTo(x + 25, y + 45); ctx.moveTo(x + 36, y + 24); ctx.lineTo(x + 66, y + 40); ctx.stroke(); break;
                        case 14: // rioolroosters
                            ctx.strokeRect(x + 7, y + 8, 56, 32); for (let grate = 0; grate < 5; grate++) { ctx.beginPath(); ctx.moveTo(x + 15 + grate * 10, y + 10); ctx.lineTo(x + 15 + grate * 10, y + 38); ctx.stroke(); } break;
                        case 15: // toetsbladen
                            ctx.strokeRect(x, y, cell - 2, 48); ctx.beginPath(); ctx.moveTo(x + 10, y + 13); ctx.lineTo(x + 62, y + 13); ctx.moveTo(x + 10, y + 24); ctx.lineTo(x + 48, y + 24); ctx.moveTo(x + 10, y + 36); ctx.lineTo(x + 58, y + 36); ctx.stroke(); break;
                        case 17: // kasteelsteen
                            ctx.strokeRect(x, y, cell - 2, 48); ctx.beginPath(); ctx.moveTo(x, y + 24); ctx.lineTo(x + 72, y + 24); ctx.moveTo(x + 36, y); ctx.lineTo(x + 36, y + 24); ctx.moveTo(x + 18, y + 24); ctx.lineTo(x + 18, y + 48); ctx.moveTo(x + 54, y + 24); ctx.lineTo(x + 54, y + 48); ctx.stroke(); break;
                        case 18: // glitchstrepen
                            ctx.globalAlpha = .65; ctx.fillStyle = col % 2 ? '#22d3ee' : '#f0abfc'; for (let n = 0; n < 4; n++) ctx.fillRect(x + ((n * 19 + row * 7) % 52), y + n * 10, 15 + (n % 2) * 12, 3); break;
                        case 19: // lavakloven
                            ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 8, y + 48); ctx.lineTo(x + 26, y + 31); ctx.lineTo(x + 20, y + 20); ctx.lineTo(x + 47, y + 12); ctx.lineTo(x + 62, y); ctx.stroke(); break;
                    }
                }
            }
            ctx.restore();
        }

        function drawCampaignBackdrop(viewLeft, viewRight) {
            if (gameMode !== 'normal' || !currentCampaignLevel) return;
            const palette = currentCampaignLevel.colors;
            const id = currentCampaignLevel.id - 1;
            const step = 520;
            const first = Math.floor(viewLeft / step) * step;
            ctx.save();
            ctx.globalAlpha = 0.82;
            for (let x = first; x < viewRight; x += step) {
                const panelX = x + 84;
                ctx.fillStyle = palette[3];
                ctx.globalAlpha = 0.18;
                ctx.beginPath(); ctx.roundRect(panelX, 86, 310, groundY - 270, 18); ctx.fill();
                ctx.globalAlpha = 0.8;
                ctx.strokeStyle = palette[4]; ctx.lineWidth = 4;
                ctx.strokeRect(panelX + 9, 95, 292, Math.max(70, groundY - 290));
                ctx.fillStyle = palette[4];
                switch (id) {
                    case 0: // zonnig houten schoolbord
                        ctx.fillRect(panelX + 34, 132, 230, 86); ctx.fillStyle = '#fef3c7'; ctx.font = 'bold 18px Fredoka'; ctx.fillText('WELKOM!', panelX + 78, 182); break;
                    case 1: // regenboogglas
                        for (let c = 0; c < 6; c++) { ctx.fillStyle = ['#fb7185','#fb923c','#facc15','#4ade80','#38bdf8','#c084fc'][c]; ctx.globalAlpha = .7; ctx.fillRect(panelX + 24 + c * 43, 126, 38, 118); } ctx.globalAlpha = .8; break;
                    case 2: // boekenkast
                        for (let row = 0; row < 3; row++) for (let b = 0; b < 8; b++) { ctx.fillStyle = ['#ef4444','#f59e0b','#22c55e','#3b82f6','#a855f7'][(row + b) % 5]; ctx.fillRect(panelX + 25 + b * 32, 128 + row * 48, 24, 37); } break;
                    case 3: // sport scoreboard
                        ctx.fillStyle = '#0f172a'; ctx.fillRect(panelX + 55, 125, 200, 100); ctx.fillStyle = '#facc15'; ctx.font = 'bold 26px monospace'; ctx.fillText('HOME  03 : 02', panelX + 70, 185); break;
                    case 4: // scheikunde schema
                        ctx.strokeStyle = palette[4]; ctx.lineWidth = 5; for (let n = 0; n < 5; n++) { ctx.beginPath(); ctx.arc(panelX + 60 + n * 45, 165 + (n % 2) * 28, 17, 0, Math.PI * 2); ctx.stroke(); } break;
                    case 5: // kunstgalerie
                        for (let n = 0; n < 4; n++) { ctx.fillStyle = ['#f43f5e','#f59e0b','#22c55e','#3b82f6'][n]; ctx.beginPath(); ctx.arc(panelX + 55 + n * 67, 174, 24, 0, Math.PI * 2); ctx.fill(); } break;
                    case 6: case 7: case 11: // sterren / digitale borden
                        ctx.fillStyle = '#0b1025'; ctx.fillRect(panelX + 18, 116, 274, 130); for (let n = 0; n < 24; n++) { ctx.fillStyle = n % 3 ? palette[4] : '#ffffff'; ctx.beginPath(); ctx.arc(panelX + 28 + (n * 47) % 250, 128 + (n * 29) % 105, n % 4 === 0 ? 3 : 1.5, 0, Math.PI * 2); ctx.fill(); } break;
                    case 8: case 15: // toetsweekklok
                        ctx.strokeStyle = palette[4]; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(panelX + 155, 174, 48, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(panelX + 155, 174); ctx.lineTo(panelX + 155, 140); ctx.lineTo(panelX + 183, 174); ctx.stroke(); break;
                    case 9: case 10: // lockers / bestuur
                        for (let n = 0; n < 5; n++) { ctx.fillStyle = n % 2 ? palette[4] : palette[3]; ctx.fillRect(panelX + 24 + n * 52, 112, 45, 140); ctx.strokeStyle = '#0f172a'; ctx.strokeRect(panelX + 24 + n * 52, 112, 45, 140); ctx.fillStyle = '#fef08a'; ctx.fillRect(panelX + 57 + n * 52, 175, 4, 12); } break;
                    case 12: case 13: // bliksem / ijsvitrage
                        ctx.strokeStyle = palette[4]; ctx.lineWidth = 6; for (let n = 0; n < 4; n++) { ctx.beginPath(); ctx.moveTo(panelX + 45 + n * 65, 105); ctx.lineTo(panelX + 25 + n * 65, 160); ctx.lineTo(panelX + 62 + n * 65, 184); ctx.lineTo(panelX + 39 + n * 65, 246); ctx.stroke(); } break;
                    case 14: // pijpen
                        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(panelX + 32, 106); ctx.lineTo(panelX + 32, 232); ctx.lineTo(panelX + 270, 232); ctx.stroke(); ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(panelX + 32, 232, 10, 0, Math.PI * 2); ctx.fill(); break;
                    case 16: // schaduwogen
                        ctx.fillStyle = '#0f0a1c'; ctx.fillRect(panelX + 20, 120, 270, 120); ctx.fillStyle = '#c084fc'; ctx.beginPath(); ctx.ellipse(panelX + 116, 175, 32, 13, 0, 0, Math.PI * 2); ctx.ellipse(panelX + 215, 175, 32, 13, 0, 0, Math.PI * 2); ctx.fill(); break;
                    case 17: // fortificatie
                        for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) { ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3; ctx.strokeRect(panelX + 22 + col * 66 + (row % 2) * 30, 118 + row * 43, 60, 39); } break;
                    case 18: // glitch board
                        for (let n = 0; n < 12; n++) { ctx.fillStyle = n % 2 ? '#22d3ee' : '#f0abfc'; ctx.globalAlpha = .65; ctx.fillRect(panelX + 20 + (n * 31) % 240, 125 + (n * 19) % 105, 45 + (n % 3) * 16, 5); } ctx.globalAlpha = .8; break;
                    case 19: // lava vents
                        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(panelX + 30, 236); ctx.lineTo(panelX + 74, 130); ctx.lineTo(panelX + 117, 236); ctx.fill(); ctx.beginPath(); ctx.moveTo(panelX + 151, 236); ctx.lineTo(panelX + 205, 112); ctx.lineTo(panelX + 270, 236); ctx.fill(); break;
                    default:
                        ctx.fillStyle = palette[4]; ctx.font = 'bold 38px Fredoka'; ctx.fillText(currentCampaignLevel.icon, panelX + 124, 193);
                }
            }
            ctx.restore();
        }

        function draw() {
            ctx.save();
            if (screenShake > 0) {
                ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
            }

            // 1. Achtergrond. Classic houdt exact het originele palet; elk
            // normaal level krijgt zijn eigen schoolkleuren en sfeer.
            const stageColors = gameMode === 'normal' && currentCampaignLevel
                ? currentCampaignLevel.colors
                : ['#fef3c7', '#fde68a', '#64748b', '#2563eb', '#60a5fa'];
            const ceilingColor = gameMode === 'normal' ? stageColors[3] : '#334155';
            const floorColor = gameMode === 'normal' ? stageColors[2] : '#cbd5e1';
            const floorDeepColor = gameMode === 'normal' ? stageColors[3] : '#475569';
            const wallGrad = ctx.createLinearGradient(0, 0, 0, groundY);
            wallGrad.addColorStop(0, stageColors[0]);
            wallGrad.addColorStop(0.62, stageColors[1]);
            wallGrad.addColorStop(0.6201, gameMode === 'normal' ? stageColors[2] : '#94a3b8');
            wallGrad.addColorStop(1, gameMode === 'normal' ? stageColors[2] : '#64748b');
            ctx.fillStyle = wallGrad;
            ctx.fillRect(0, 0, width, height);

            // Camera transformatie
            ctx.save();
            ctx.scale(camera.zoom, camera.zoom);
            ctx.translate(-camera.x, -camera.y);

            const viewLeft = camera.x - 200;
            const viewRight = camera.x + width / camera.zoom + 250;
            drawCampaignBackdrop(viewLeft, viewRight);

            // Plafond TL-balken
            ctx.fillStyle = ceilingColor;
            ctx.fillRect(viewLeft, -200, viewRight - viewLeft, 224);
            const firstLightX = Math.floor(viewLeft / 280) * 280;
            for (let lx = firstLightX; lx < viewRight; lx += 280) {
                ctx.fillStyle = '#f8fafc';
                ctx.fillRect(lx + 40, 6, 110, 10);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
                ctx.beginPath();
                ctx.moveTo(lx + 40, 16);
                ctx.lineTo(lx + 150, 16);
                ctx.lineTo(lx + 190, groundY * 0.6);
                ctx.lineTo(lx, groundY * 0.6);
                ctx.closePath();
                ctx.fill();
            }

            if (gameMode === 'normal' && currentCampaignLevel) {
                ctx.fillStyle = currentCampaignLevel.colors[3];
                ctx.globalAlpha = 0.88;
                ctx.font = 'bold 16px Fredoka';
                ctx.textAlign = 'left';
                ctx.fillText(`${currentCampaignLevel.icon} ${currentCampaignLevel.school} · ${currentCampaignLevel.theme}`, viewLeft + 24, 52);
                ctx.globalAlpha = 1;
            }

            // Classic bewaart zijn originele kluisjeswand; iedere campaign-school
            // krijgt in plaats daarvan de eigen getekende omgeving hierboven.
            if (gameMode !== 'normal') lockersBg.forEach(item => {
                if (item.x + 200 < viewLeft || item.x > viewRight) return;
                if (item.hasWindow) {
                    ctx.fillStyle = '#475569';
                    ctx.fillRect(item.x, 70, 120, 130);
                    ctx.fillStyle = '#7dd3fc';
                    ctx.fillRect(item.x + 8, 78, 104, 114);
                    ctx.fillStyle = '#f8fafc';
                    ctx.fillRect(item.x + 58, 78, 5, 114);
                    ctx.fillRect(item.x + 8, 132, 104, 5);
                } else {
                    for (let k = 0; k < 3; k++) {
                        const kx = item.x + k * 44;
                        const ky = groundY - 195;
                        ctx.fillStyle = item.color;
                        ctx.fillRect(kx, ky, 40, 175);
                        ctx.strokeStyle = '#1e293b';
                        ctx.lineWidth = 1.5;
                        ctx.strokeRect(kx, ky, 40, 175);
                        ctx.fillStyle = '#1e293b';
                        ctx.fillRect(kx + 10, ky + 18, 20, 3);
                        ctx.fillRect(kx + 10, ky + 25, 20, 3);
                        ctx.fillRect(kx + 31, ky + 85, 4, 12);
                    }
                }
            });

            // 3. 2.5D Schoolvloer & trapgaten
            ctx.fillStyle = floorColor;
            ctx.fillRect(viewLeft, groundY + DEPTH_Y, viewRight - viewLeft, height - groundY + 120);

            ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
            ctx.lineWidth = 2;
            const tileStep = 80;
            const firstTileX = Math.floor(viewLeft / tileStep) * tileStep;
            for (let tx = firstTileX; tx < viewRight; tx += tileStep) {
                ctx.beginPath();
                ctx.moveTo(tx + DEPTH_X, groundY + DEPTH_Y);
                ctx.lineTo(tx, groundY);
                ctx.lineTo(tx - 24, height + 100);
                ctx.stroke();
            }

            ctx.fillStyle = floorDeepColor;
            ctx.fillRect(viewLeft, groundY, viewRight - viewLeft, height - groundY + 100);
            drawCampaignFloor(viewLeft, viewRight);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(viewLeft, groundY, viewRight - viewLeft, 6);

            pits.forEach(pit => {
                if (pit.x + pit.w < viewLeft || pit.x > viewRight) return;
                ctx.fillStyle = '#090d16';
                ctx.beginPath();
                ctx.moveTo(pit.x + DEPTH_X, groundY + DEPTH_Y);
                ctx.lineTo(pit.x + pit.w + DEPTH_X, groundY + DEPTH_Y);
                ctx.lineTo(pit.x + pit.w, groundY);
                ctx.lineTo(pit.x, groundY);
                ctx.closePath();
                ctx.fill();
                ctx.fillRect(pit.x, groundY, pit.w, height - groundY + 100);

                ctx.fillStyle = '#facc15';
                ctx.fillRect(pit.x - 18, groundY - 26, 14, 26);
                ctx.fillStyle = '#0f172a';
                ctx.font = 'bold 11px Fredoka';
                ctx.fillText('!', pit.x - 13, groundY - 9);
            });

            // Zwaartekrachtkamers: paarse velden die de speler kort naar het
            // plafond trekken en daarna veilig terug op de vloer zetten.
            gravityZones.forEach((zone) => {
                if (zone.x + zone.w < viewLeft || zone.x > viewRight) return;
                ctx.fillStyle = 'rgba(139, 92, 246, 0.16)';
                ctx.fillRect(zone.x, 24, zone.w, groundY - 24);
                ctx.strokeStyle = 'rgba(196, 181, 253, 0.75)';
                ctx.setLineDash([10, 8]);
                ctx.strokeRect(zone.x, 28, zone.w, groundY - 28);
                ctx.setLineDash([]);
                ctx.fillStyle = '#ddd6fe';
                ctx.font = 'bold 12px Fredoka';
                ctx.fillText('🧲 PLAFONDBAAN', zone.x + 10, 48);
            });

            // 4. Platforms
            platforms.forEach(p => {
                if (p.x + p.w + 40 < viewLeft || p.x > viewRight) return;
                if (p.type === 'gravityswitch') {
                    draw25DBox(p.x, p.y, p.w, p.h, '#7c3aed', '#c4b5fd', '#4c1d95');
                    ctx.fillStyle = '#f5f3ff'; ctx.font = 'bold 10px Fredoka'; ctx.textAlign = 'center';
                    ctx.fillText('JUMP 🧲', p.x + p.w / 2, p.y + 15); ctx.textAlign = 'left';
                } else if (p.type === 'gymmat') {
                    draw25DBox(p.x, p.y, p.w, p.h, gameMode === 'normal' ? stageColors[3] : '#0284c7', gameMode === 'normal' ? stageColors[4] : '#38bdf8', gameMode === 'normal' ? stageColors[2] : '#0369a1');
                    ctx.fillStyle = '#e0f2fe';
                    ctx.font = 'bold 11px Fredoka';
                    ctx.fillText('GYMMAT ⬆️', p.x + 14, p.y + 17);
                } else if (p.type === 'locker') {
                    draw25DBox(p.x, p.y, p.w, p.h, gameMode === 'normal' ? stageColors[3] : '#2563eb', gameMode === 'normal' ? stageColors[4] : '#60a5fa', gameMode === 'normal' ? stageColors[2] : '#1d4ed8');
                    ctx.strokeStyle = '#1e3a8a';
                    ctx.strokeRect(p.x + 8, p.y + 8, p.w - 16, p.h - 16);
                } else if (p.type === 'bookshelf') {
                    draw25DBox(p.x, p.y, p.w, p.h, '#92400e', '#b45309', '#78350f');
                    const bookColors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#a855f7'];
                    const rows = Math.max(1, Math.floor((p.h - 14) / 34));
                    for (let row = 0; row < rows; row++) {
                        const shelfY = p.y + 12 + row * 34;
                        ctx.fillStyle = '#451a03';
                        ctx.fillRect(p.x + 6, shelfY + 22, p.w - 12, 4);
                        const booksCount = Math.floor((p.w - 16) / 13);
                        for (let b = 0; b < booksCount; b++) {
                            ctx.fillStyle = bookColors[(b + row) % bookColors.length];
                            ctx.fillRect(p.x + 10 + b * 13, shelfY + 4, 10, 18);
                        }
                    }
                } else if (p.type === 'moving') {
                    draw25DBox(p.x, p.y, p.w, p.h, gameMode === 'normal' ? stageColors[4] : '#f59e0b', gameMode === 'normal' ? stageColors[3] : '#fcd34d', gameMode === 'normal' ? stageColors[2] : '#d97706');
                } else if (p.type === 'desk' || p.type === 'cafeteriaTable' || p.type === 'bench' || p.type === 'musicStage') {
                    const wood = p.type === 'musicStage' ? ['#6d28d9','#c4b5fd','#4c1d95'] : p.type === 'cafeteriaTable' ? ['#b45309','#fbbf24','#78350f'] : ['#92400e','#d6a76b','#713f12'];
                    draw25DBox(p.x, p.y, p.w, p.h, wood[0], wood[1], wood[2]);
                    if (p.type === 'cafeteriaTable') {
                        ctx.fillStyle = '#f97316'; ctx.fillRect(p.x + 14, p.y - 5, 20, 6);
                        ctx.fillStyle = '#22c55e'; ctx.fillRect(p.x + 48, p.y - 5, 18, 6);
                        ctx.fillStyle = '#f8fafc'; ctx.fillRect(p.x + 82, p.y - 5, 18, 6);
                    } else if (p.type === 'desk') {
                        ctx.fillStyle = '#fef3c7'; ctx.fillRect(p.x + 12, p.y + 4, Math.min(28, p.w - 20), 4);
                    } else if (p.type === 'musicStage') {
                        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 17px Fredoka'; ctx.fillText('♫  ♪', p.x + 20, p.y + 18);
                    }
                } else if (p.type === 'labBench' || p.type === 'server' || p.type === 'planter' || p.type === 'coral') {
                    const palette = p.type === 'labBench' ? ['#0f766e','#5eead4','#134e4a'] : p.type === 'server' ? ['#1e293b','#64748b','#0f172a'] : p.type === 'planter' ? ['#854d0e','#a3e635','#422006'] : ['#0e7490','#67e8f9','#164e63'];
                    draw25DBox(p.x, p.y, p.w, p.h, palette[0], palette[1], palette[2]);
                    if (p.type === 'labBench') {
                        ctx.fillStyle = '#a7f3d0'; ctx.fillRect(p.x + 12, p.y - 10, 12, 11); ctx.fillRect(p.x + 34, p.y - 15, 10, 16);
                        ctx.fillStyle = '#f472b6'; ctx.fillRect(p.x + 36, p.y - 7, 7, 7);
                    } else if (p.type === 'server') {
                        for (let led = 0; led < Math.min(5, Math.floor(p.w / 18)); led++) { ctx.fillStyle = led % 2 ? '#22d3ee' : '#a3e635'; ctx.fillRect(p.x + 10 + led * 15, p.y + 6, 5, 5); }
                        ctx.strokeStyle = '#94a3b8'; ctx.strokeRect(p.x + 5, p.y + 4, p.w - 10, p.h - 7);
                    } else if (p.type === 'planter') {
                        ctx.strokeStyle = '#4d7c0f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(p.x + p.w / 2, p.y); ctx.lineTo(p.x + p.w / 2, p.y - 34); ctx.moveTo(p.x + p.w / 2, p.y - 20); ctx.lineTo(p.x + p.w / 2 - 15, p.y - 28); ctx.moveTo(p.x + p.w / 2, p.y - 15); ctx.lineTo(p.x + p.w / 2 + 16, p.y - 27); ctx.stroke();
                    } else {
                        ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y - 8, 11, 0, Math.PI * 2); ctx.fill();
                        ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y - 8, 4, 0, Math.PI * 2); ctx.fill();
                    }
                } else if (p.type === 'pianoKey') {
                    draw25DBox(p.x, p.y, p.w, p.h, p.variant ? '#111827' : '#e2e8f0', p.variant ? '#475569' : '#ffffff', '#334155');
                    if (!p.variant) for (let key = 1; key < 5; key++) { ctx.fillStyle = '#0f172a'; ctx.fillRect(p.x + key * 13, p.y, 6, 12); }
                } else if (p.type === 'paintBlock') {
                    const color = p.color || '#e879f9'; draw25DBox(p.x, p.y, p.w, p.h, color, '#f8fafc', '#581c87');
                    ctx.globalAlpha = .55; ctx.fillStyle = '#ffffff';
                    for (let dot = 0; dot < 4; dot++) { ctx.beginPath(); ctx.arc(p.x + 12 + dot * 16, p.y + 10, 3 + dot % 2, 0, Math.PI * 2); ctx.fill(); }
                    ctx.globalAlpha = 1;
                } else {
                    draw25DBox(p.x, p.y, p.w, p.h, '#475569', '#94a3b8', '#334155');
                }
            });

            if (gameMode === 'normal' && campaignEndX > 0) {
                const gateX = campaignEndX - 200;
                if (gateX > viewLeft - 220 && gateX < viewRight + 220) {
                    const pulse = 1 + Math.sin(performance.now() / 180) * .06;
                    ctx.save(); ctx.translate(gateX, groundY - 12); ctx.scale(pulse, pulse);
                    const portal = ctx.createLinearGradient(-58, 0, 58, 0); portal.addColorStop(0, '#22c55e'); portal.addColorStop(.5, '#fef08a'); portal.addColorStop(1, '#06b6d4');
                    ctx.shadowColor = '#6ee7b7'; ctx.shadowBlur = 30; ctx.strokeStyle = portal; ctx.lineWidth = 15;
                    ctx.beginPath(); ctx.moveTo(-58, 0); ctx.lineTo(-58, -176); ctx.quadraticCurveTo(0, -246, 58, -176); ctx.lineTo(58, 0); ctx.stroke();
                    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(16,185,129,.23)'; ctx.beginPath(); ctx.ellipse(0, -91, 49, 79, 0, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(-62, -236, 124, 36, 12); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 20px Fredoka'; ctx.textAlign = 'center'; ctx.fillText('FINISH!', 0, -211);
                    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px Fredoka'; ctx.fillText('SCHOOL ONTSNAPT', 0, -20);
                    ctx.font = '22px Fredoka'; ctx.fillText('🏁', 0, -250); ctx.restore();
                }
            }

            // 5. Munten
            coins.forEach(c => {
                if (c.x + 30 < viewLeft || c.x - 30 > viewRight) return;
                const spinWidth = Math.max(3, Math.abs(Math.cos(c.phase)) * c.r);
                ctx.save();
                ctx.translate(c.x, c.y + Math.sin(c.phase * 0.7) * 4);
                ctx.fillStyle = '#b45309';
                ctx.beginPath();
                ctx.ellipse(2, 0, spinWidth, c.r, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#facc15';
                ctx.beginPath();
                ctx.ellipse(0, 0, spinWidth, c.r, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#fef08a';
                ctx.lineWidth = 1.5;
                ctx.stroke();
                ctx.restore();
            });

            // 6. Power-ups
            powerups.forEach(pu => {
                if (pu.x + 40 < viewLeft || pu.x - 40 > viewRight) return;
                const bobY = pu.y + Math.sin(pu.phase) * 6;
                ctx.save();
                ctx.translate(pu.x, bobY);
                ctx.fillStyle = pu.type === 'shield' ? '#0284c7' : '#d97706';
                ctx.beginPath();
                ctx.arc(0, 0, 18, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2.5;
                ctx.stroke();
                ctx.font = '18px Fredoka';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const powerupIcons = { shield: '📄', boost: '⚡', spring: '🌀', hallpass: '🎟️', decoy: '🎭', magnet: '🧲', slow: '⏳' };
                ctx.fillText(powerupIcons[pu.type] || '✨', 0, 1);
                ctx.restore();
            });

            // 7. Groepen Docenten op je pad
            teacherGroups.forEach(tg => {
                if (tg.x + tg.w + 40 < viewLeft || tg.x - 40 > viewRight) return;
                drawTeacherCharacter(tg.x, tg.y, tg.w, tg.h, tg.shirtColor, tg.subject, tg.stunnedTimer > 0, tg.phase * 2, false);
            });

            // 8. Vliegende projectielen
            projectiles.forEach(pr => {
                if (pr.x + 50 < viewLeft || pr.x - 50 > viewRight) return;
                ctx.save();
                ctx.translate(pr.x + pr.w / 2, pr.y + pr.h / 2);
                ctx.rotate(pr.rot);
                if (pr.kind === 'eraser') {
                    ctx.fillStyle = '#1e293b'; ctx.fillRect(-15, -7, 30, 9);
                    ctx.fillStyle = '#f59e0b'; ctx.fillRect(-15, 2, 30, 5);
                } else if (pr.kind === 'laser') {
                    ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 18;
                    ctx.fillStyle = '#fb7185'; ctx.fillRect(-pr.w / 2, -pr.h / 2, pr.w, pr.h);
                    ctx.fillStyle = '#fff1f2'; ctx.fillRect(-pr.w / 2, -2, pr.w, 4); ctx.shadowBlur = 0;
                } else if (pr.kind === 'bubble') {
                    ctx.fillStyle = 'rgba(103,232,249,.72)'; ctx.strokeStyle = '#cffafe'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.ellipse(0, 0, pr.w / 2, pr.h / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-3, -3, 2, 0, Math.PI * 2); ctx.fill();
                } else if (pr.kind === 'apple') {
                    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, 1, 12, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(5, -10, 6, 3, -.4, 0, Math.PI * 2); ctx.fill();
                } else {
                    ctx.fillStyle = '#fde047'; ctx.fillRect(-18, -4, 36, 8);
                    ctx.strokeStyle = '#854d0e'; ctx.strokeRect(-18, -4, 36, 8);
                }
                ctx.restore();
            });

            // 9. Speler Trail & Speler Karakter
            player.trail.forEach(t => {
                ctx.fillStyle = t.color;
                ctx.globalAlpha = Math.max(0, t.life * 2.5);
                ctx.beginPath();
                ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
                ctx.fill();
            });
            ctx.globalAlpha = 1;

            drawPlayerCharacter();

            // 10. Alle achtervolgers tekenen (eerst de normale docenten, dan de grote Conciërge op de voorgrond!)
            const sortedChasers = [...chasers].sort((a, b) => (a.role === 'janitor' ? 1 : -1));
            sortedChasers.forEach(c => {
                if (c.role === 'janitor') {
                    drawJanitorCharacter(c);
                } else {
                    drawTeacherCharacter(c.x, c.y, c.w, c.h, c.shirtColor, c.name, false, c.animFrame, true);
                }
            });

            // 11. Partikels & Zwevende Teksten
            particles.forEach(pt => {
                ctx.fillStyle = pt.color;
                ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
                ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
            });
            ctx.globalAlpha = 1;

            floatingTexts.forEach(ft => {
                ctx.save();
                ctx.font = 'bold 16px Fredoka';
                ctx.textAlign = 'center';
                ctx.globalAlpha = Math.min(1, ft.life * 1.4);
                ctx.fillStyle = '#0f172a';
                ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
                ctx.fillStyle = ft.color;
                ctx.fillText(ft.text, ft.x, ft.y);
                ctx.restore();
            });

            ctx.restore(); // Einde camera-transformatie

            // 12. Gevaren-pijl aan linkerrand als de achtervolgers buiten beeld zitten
            if (gameState === 'PLAYING' && chasers.length > 0) {
                const frontChaser = chasers.reduce((best, c) => (c.x > best.x ? c : best), chasers[0]);
                if (frontChaser.x + frontChaser.w < camera.x) {
                    const distOffscreen = Math.max(1, Math.round((camera.x - frontChaser.x) / 24));
                    const isJanitorLeading = frontChaser.role === 'janitor';
                    ctx.save();
                    ctx.fillStyle = isJanitorLeading ? '#d97706' : '#dc2626';
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.roundRect(14, height * 0.48, 134, 36, 12);
                    ctx.fill();
                    ctx.stroke();

                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 13px Fredoka';
                    ctx.textAlign = 'left';
                    ctx.fillText(`⬅️ ${isJanitorLeading ? '🧹' : '😡'} ${distOffscreen} m (${chasers.length}x)`, 22, height * 0.48 + 23);
                    ctx.restore();
                }
            }

            ctx.restore();
        }

        function drawPlayerCharacter() {
            if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) {
                return;
            }

            const outfit = getEquippedOutfit();
            ctx.save();
            const cx = player.x + player.w / 2;
            const bottomY = player.y + player.h;

            const anchorY = player.gravityInverted ? player.y : bottomY;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
            ctx.beginPath();
            ctx.ellipse(cx, anchorY, 18, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.translate(cx, anchorY);
            ctx.scale(player.squashX, player.squashY * (player.gravityInverted ? -1 : 1));

            const bodyH = player.h;
            const legSwing = player.grounded ? Math.sin(player.animFrame) * 7 : 5;

            ctx.fillStyle = outfit.bag;
            ctx.beginPath();
            ctx.roundRect(-21, -bodyH + 18, 12, bodyH * 0.44, 5);
            ctx.fill();

            ctx.fillStyle = outfit.pants;
            ctx.fillRect(-10 + legSwing * 0.5, -18, 8, 18);
            ctx.fillRect(2 - legSwing * 0.5, -18, 8, 18);

            ctx.fillStyle = outfit.hoodie;
            ctx.beginPath();
            ctx.roundRect(-14, -bodyH + 16, 28, bodyH - 30, 8);
            ctx.fill();

            ctx.fillStyle = '#fed7aa';
            ctx.beginPath();
            ctx.arc(2, -bodyH + 10, 12, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#0f172a';
            ctx.fillRect(6, -bodyH + 7, 3.5, 4);

            if (outfit.hat === 'cap') {
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.arc(2, -bodyH + 6, 12, Math.PI, 0);
                ctx.fill();
                ctx.fillRect(-16, -bodyH + 4, 14, 4);
            } else if (outfit.hat === 'ninja') {
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(-10, -bodyH + 2, 24, 6);
                ctx.fillStyle = '#ef4444';
                ctx.fillRect(-10, -bodyH + 4, 24, 3);
            } else if (outfit.hat === 'visor') {
                ctx.fillStyle = '#22d3ee';
                ctx.fillRect(2, -bodyH + 6, 13, 5);
            } else if (outfit.hat === 'sweatband') {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(-10, -bodyH + 2, 24, 4);
            } else if (outfit.hat === 'crown') {
                ctx.fillStyle = '#facc15';
                ctx.beginPath();
                ctx.moveTo(-8, -bodyH);
                ctx.lineTo(-8, -bodyH - 10);
                ctx.lineTo(-2, -bodyH - 4);
                ctx.lineTo(3, -bodyH - 12);
                ctx.lineTo(8, -bodyH - 4);
                ctx.lineTo(12, -bodyH - 10);
                ctx.lineTo(12, -bodyH);
                ctx.closePath();
                ctx.fill();
            } else if (outfit.hat === 'beanie') {
                ctx.fillStyle = '#db2777'; ctx.beginPath(); ctx.arc(2, -bodyH + 5, 13, Math.PI, 0); ctx.fill();
                ctx.fillRect(-10, -bodyH + 3, 24, 4); ctx.beginPath(); ctx.arc(2, -bodyH - 8, 3, 0, Math.PI * 2); ctx.fill();
            } else if (outfit.hat === 'goggles') {
                ctx.fillStyle = '#0f172a'; ctx.fillRect(-12, -bodyH + 2, 27, 5);
                ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-3, -bodyH + 6, 5, 0, Math.PI * 2); ctx.arc(8, -bodyH + 6, 5, 0, Math.PI * 2); ctx.stroke();
            } else if (outfit.hat === 'wizard') {
                ctx.fillStyle = '#6d28d9'; ctx.beginPath(); ctx.moveTo(-11, -bodyH + 3); ctx.lineTo(1, -bodyH - 20); ctx.lineTo(15, -bodyH + 3); ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(1, -bodyH - 10, 2, 0, Math.PI * 2); ctx.fill();
            } else if (outfit.hat === 'antenna') {
                ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(2, -bodyH + 1); ctx.lineTo(2, -bodyH - 12); ctx.stroke();
                ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(2, -bodyH - 14, 4, 0, Math.PI * 2); ctx.fill();
            } else if (outfit.hat === 'helmet') {
                ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(2, -bodyH + 5, 14, Math.PI, 0); ctx.fill(); ctx.fillRect(-12, -bodyH + 4, 29, 4);
            } else if (outfit.hat === 'halo') {
                ctx.strokeStyle = '#a7f3d0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(2, -bodyH - 5, 11, 4, 0, 0, Math.PI * 2); ctx.stroke();
            } else if (outfit.hat === 'mortarboard') {
                ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.moveTo(-15, -bodyH + 2); ctx.lineTo(2, -bodyH - 7); ctx.lineTo(19, -bodyH + 2); ctx.lineTo(2, -bodyH + 8); ctx.closePath(); ctx.fill();
                ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(16, -bodyH + 2); ctx.lineTo(18, -bodyH + 12); ctx.stroke();
            } else if (outfit.hat === 'headphones') {
                ctx.strokeStyle = outfit.bag; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(2, -bodyH + 5, 14, Math.PI, 0); ctx.stroke();
                ctx.fillStyle = outfit.hoodieDark; ctx.fillRect(-13, -bodyH + 4, 6, 13); ctx.fillRect(11, -bodyH + 4, 6, 13);
                ctx.fillStyle = outfit.bag; ctx.fillRect(-12, -bodyH + 6, 4, 8); ctx.fillRect(12, -bodyH + 6, 4, 8);
            } else if (outfit.hat === 'cat' || outfit.hat === 'fox' || outfit.hat === 'owl') {
                ctx.fillStyle = outfit.hoodieDark; ctx.beginPath(); ctx.moveTo(-12, -bodyH + 3); ctx.lineTo(-10, -bodyH - 14); ctx.lineTo(1, -bodyH + 1); ctx.closePath(); ctx.moveTo(5, -bodyH + 1); ctx.lineTo(16, -bodyH - 14); ctx.lineTo(17, -bodyH + 4); ctx.closePath(); ctx.fill();
                ctx.fillStyle = outfit.bag; ctx.beginPath(); ctx.moveTo(-9, -bodyH - 1); ctx.lineTo(-10, -bodyH - 9); ctx.lineTo(-4, -bodyH); ctx.closePath(); ctx.moveTo(9, -bodyH); ctx.lineTo(15, -bodyH - 9); ctx.lineTo(13, -bodyH - 1); ctx.closePath(); ctx.fill();
                if (outfit.hat === 'owl') { ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-4, -bodyH + 7, 5, 0, Math.PI * 2); ctx.arc(9, -bodyH + 7, 5, 0, Math.PI * 2); ctx.fill(); }
            } else if (outfit.hat === 'beret') {
                ctx.fillStyle = outfit.hoodie; ctx.beginPath(); ctx.ellipse(2, -bodyH + 2, 15, 8, -.15, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(-12, -bodyH + 1, 25, 3);
            } else if (outfit.hat === 'flower') {
                ctx.fillStyle = outfit.bag; for (let petal = 0; petal < 5; petal++) { const angle = petal * Math.PI * 2 / 5; ctx.beginPath(); ctx.arc(3 + Math.cos(angle) * 6, -bodyH - 2 + Math.sin(angle) * 6, 4, 0, Math.PI * 2); ctx.fill(); }
                ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(3, -bodyH - 2, 3, 0, Math.PI * 2); ctx.fill();
            } else if (outfit.hat === 'devil') {
                ctx.fillStyle = outfit.bag; ctx.beginPath(); ctx.moveTo(-9, -bodyH + 2); ctx.lineTo(-14, -bodyH - 13); ctx.lineTo(0, -bodyH - 2); ctx.closePath(); ctx.moveTo(5, -bodyH - 2); ctx.lineTo(19, -bodyH - 13); ctx.lineTo(14, -bodyH + 3); ctx.closePath(); ctx.fill();
            } else if (outfit.hat === 'bun') {
                ctx.fillStyle = outfit.bag; ctx.beginPath(); ctx.arc(-8, -bodyH - 2, 7, 0, Math.PI * 2); ctx.arc(13, -bodyH - 2, 7, 0, Math.PI * 2); ctx.fill();
            } else if (outfit.hat === 'pirate') {
                ctx.fillStyle = outfit.hoodieDark; ctx.beginPath(); ctx.moveTo(-15, -bodyH + 1); ctx.quadraticCurveTo(-5, -bodyH - 18, 13, -bodyH - 3); ctx.lineTo(18, -bodyH + 2); ctx.closePath(); ctx.fill(); ctx.fillStyle = outfit.bag; ctx.fillRect(-13, -bodyH, 27, 4); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(10, -bodyH + 8, 4, 0, Math.PI * 2); ctx.fill();
            } else if (outfit.hat === 'chef') {
                ctx.fillStyle = '#f8fafc'; ctx.fillRect(-12, -bodyH + 1, 28, 5); ctx.beginPath(); ctx.arc(-7, -bodyH - 2, 7, 0, Math.PI * 2); ctx.arc(2, -bodyH - 6, 8, 0, Math.PI * 2); ctx.arc(11, -bodyH - 2, 7, 0, Math.PI * 2); ctx.fill();
            } else if (outfit.hat === 'antlers') {
                ctx.strokeStyle = outfit.bag; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-7, -bodyH + 1); ctx.lineTo(-10, -bodyH - 13); ctx.lineTo(-16, -bodyH - 18); ctx.moveTo(-10, -bodyH - 13); ctx.lineTo(-3, -bodyH - 19); ctx.moveTo(10, -bodyH + 1); ctx.lineTo(13, -bodyH - 13); ctx.lineTo(19, -bodyH - 18); ctx.moveTo(13, -bodyH - 13); ctx.lineTo(7, -bodyH - 19); ctx.stroke();
            } else if (outfit.hat === 'mohawk') {
                ctx.fillStyle = outfit.bag; for (let spike = 0; spike < 4; spike++) { ctx.beginPath(); ctx.moveTo(-9 + spike * 6, -bodyH + 1); ctx.lineTo(-7 + spike * 6, -bodyH - 12 - (spike % 2) * 3); ctx.lineTo(-2 + spike * 6, -bodyH + 1); ctx.fill(); }
            } else if (outfit.hat === 'samurai') {
                ctx.fillStyle = outfit.hoodieDark; ctx.beginPath(); ctx.moveTo(-15, -bodyH + 3); ctx.lineTo(-11, -bodyH - 9); ctx.lineTo(2, -bodyH - 15); ctx.lineTo(15, -bodyH - 8); ctx.lineTo(18, -bodyH + 3); ctx.closePath(); ctx.fill(); ctx.fillStyle = outfit.bag; ctx.fillRect(-11, -bodyH + 1, 27, 4); ctx.beginPath(); ctx.arc(2, -bodyH - 14, 4, 0, Math.PI * 2); ctx.fill();
            } else if (outfit.hat === 'icecrown') {
                ctx.fillStyle = outfit.bag; ctx.beginPath(); ctx.moveTo(-13, -bodyH + 1); ctx.lineTo(-11, -bodyH - 10); ctx.lineTo(-4, -bodyH - 3); ctx.lineTo(1, -bodyH - 19); ctx.lineTo(7, -bodyH - 4); ctx.lineTo(15, -bodyH - 12); ctx.lineTo(15, -bodyH + 2); ctx.closePath(); ctx.fill();
            }

            if (player.shield) {
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(0, -bodyH / 2, bodyH * 0.65, 0, Math.PI * 2);
                ctx.stroke();
            }

            ctx.restore();
        }

        function drawTeacherCharacter(x, y, w, h, shirtColor, label, isStunned, animPhase, isChaser = false) {
            ctx.save();
            const cx = x + w / 2;
            const bottomY = y + h;

            ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
            ctx.beginPath();
            ctx.ellipse(cx, bottomY, 20, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.translate(cx, bottomY);
            if (isStunned) {
                ctx.rotate(0.25);
                ctx.globalAlpha = 0.78;
            }

            const legSwing = isStunned ? 0 : Math.sin(animPhase) * 6;

            ctx.fillStyle = '#1e293b';
            ctx.fillRect(-11 + legSwing * 0.4, -22, 9, 22);
            ctx.fillRect(2 - legSwing * 0.4, -22, 9, 22);

            ctx.fillStyle = shirtColor;
            ctx.beginPath();
            ctx.roundRect(-16, -h + 20, 32, h - 40, 7);
            ctx.fill();

            ctx.fillStyle = '#facc15';
            ctx.fillRect(isChaser ? 4 : -4, -h + 24, 5, 18);

            if (isChaser) {
                const armReach = Math.sin(animPhase * 1.4) * 5;
                ctx.fillStyle = shirtColor;
                ctx.fillRect(10, -h + 26 + armReach * 0.3, 16, 8);
                ctx.fillStyle = '#fed7aa';
                ctx.beginPath();
                ctx.arc(27, -h + 30 + armReach * 0.3, 4.5, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.fillStyle = '#fed7aa';
            ctx.beginPath();
            ctx.arc(0, -h + 11, 13, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            if (isChaser) {
                ctx.moveTo(2, -h + 6);
                ctx.lineTo(10, -h + 9);
            } else {
                ctx.moveTo(-10, -h + 9);
                ctx.lineTo(-2, -h + 6);
            }
            ctx.stroke();

            ctx.font = 'bold 11px Fredoka';
            ctx.textAlign = 'center';
            ctx.fillStyle = isStunned ? '#fbbf24' : '#ffffff';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 3;
            const tagText = isStunned ? '💫 VERDOOFD' : label;
            ctx.strokeText(tagText, 0, -h - 8);
            ctx.fillText(tagText, 0, -h - 8);

            ctx.restore();
        }

        // Specifieke grote, gespierde Conciërge met werkoverall, sleutelbos en bezem!
        function drawJanitorCharacter(c) {
            ctx.save();
            const cx = c.x + c.w / 2;
            const bottomY = c.y + c.h;
            const h = c.h;

            // Zware grondschaduw
            ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
            ctx.beginPath();
            ctx.ellipse(cx, bottomY, 28, 7, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.translate(cx, bottomY);
            const legSwing = Math.sin(c.animFrame) * 8;

            // Stevige werklaarzen & broekspijpen
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(-16 + legSwing * 0.45, -28, 13, 28);
            ctx.fillRect(3 - legSwing * 0.45, -28, 13, 28);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-16 + legSwing * 0.45, -8, 15, 8);
            ctx.fillRect(3 - legSwing * 0.45, -8, 15, 8);

            // Brede werkoverall (blauw) over grijs shirt
            ctx.fillStyle = '#475569';
            ctx.beginPath();
            ctx.roundRect(-23, -h + 26, 46, h - 50, 10);
            ctx.fill();

            ctx.fillStyle = '#1d4ed8';
            ctx.beginPath();
            ctx.roundRect(-20, -h + 34, 40, h - 58, 8);
            ctx.fill();
            // Bretels & gouden knopen
            ctx.fillRect(-15, -h + 26, 7, 14);
            ctx.fillRect(8, -h + 26, 7, 14);
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(-11.5, -h + 38, 2.5, 0, Math.PI * 2);
            ctx.arc(11.5, -h + 38, 2.5, 0, Math.PI * 2);
            ctx.fill();

            // Rinkelende gouden sleutelbos aan zijn riem
            const keySwing = Math.sin(c.animFrame * 1.6) * 4;
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(16 + keySwing * 0.3, -34, 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.fillRect(15 + keySwing * 0.5, -30, 3, 9);

            // Bezem in zijn achterste hand
            ctx.save();
            ctx.translate(-18, -h + 44);
            ctx.rotate(-0.45 + Math.sin(c.animFrame) * 0.08);
            ctx.fillStyle = '#92400e';
            ctx.fillRect(-3, -38, 6, 68);
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.roundRect(-10, -52, 20, 16, 4);
            ctx.fill();
            ctx.restore();

            // Grote grijpende voorarm
            const armReach = Math.sin(c.animFrame * 1.4) * 6;
            ctx.fillStyle = '#475569';
            ctx.fillRect(16, -h + 32 + armReach * 0.3, 20, 11);
            ctx.fillStyle = '#fed7aa';
            ctx.beginPath();
            ctx.arc(38, -h + 37.5 + armReach * 0.3, 6, 0, Math.PI * 2);
            ctx.fill();

            // Groot hoofd & werkpet
            ctx.fillStyle = '#fed7aa';
            ctx.beginPath();
            ctx.arc(0, -h + 15, 16, 0, Math.PI * 2);
            ctx.fill();

            // Conciërge pet
            ctx.fillStyle = '#1e3a8a';
            ctx.beginPath();
            ctx.arc(0, -h + 10, 16, Math.PI, 0);
            ctx.fill();
            ctx.fillRect(0, -h + 7, 22, 5);

            // Boze wenkbrauwen & snor
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(3, -h + 11);
            ctx.lineTo(13, -h + 14);
            ctx.stroke();

            ctx.fillStyle = '#475569';
            ctx.fillRect(4, -h + 18, 11, 4);

            // Opvallend gouden naamlabel boven de Conciërge
            ctx.font = 'bold 12px Fredoka';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fde047';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 3.5;
            const tagText = `🧹 ${c.name}`;
            ctx.strokeText(tagText, 0, -h - 10);
            ctx.fillText(tagText, 0, -h - 10);

            ctx.restore();
        }

        // ==========================================
        // 11. HUD & SHOP UI UPDATES
        // ==========================================
        function updateHUD(closestGap = 245) {
            document.getElementById('scoreDisplay').textContent = `${Math.floor(distanceMeters)} m`;
            if (gameMode === 'normal' && currentCampaignLevel) {
                const routeProgress = campaignEndX > startWorldX ? Math.min(100, Math.floor(((player.x - startWorldX) / (campaignEndX - startWorldX)) * 100)) : 0;
                document.getElementById('campaignHudLabel').textContent = `${currentCampaignLevel.icon} ${currentCampaignLevel.id}/20 · ${routeProgress}% · ${routeProgress >= 88 ? '🚪 FINISH' : currentCampaignLevel.school}`;
            }
            document.getElementById('hudCoinsDisplay').textContent = saveData.coins;
            document.getElementById('livesDisplay').textContent = '❤️'.repeat(Math.max(0, player.lives)) || '💔';

            const count = chasers.length;
            const hasJanitor = chasers.some(c => c.role === 'janitor');
            const chaserLabel = count === 1
                ? saveData.teacherName
                : `${count} Achtervolgers${hasJanitor ? ' + 🧹' : ''}`;
            document.getElementById('hudChaserStatus').textContent = chaserLabel;

            const dashUpgrade = saveData.upgrades.dash;
            const maxCd = Math.max(0.85, 1.85 - dashUpgrade * 0.32);
            const dashPct = player.dashCooldown <= 0 ? 100 : Math.max(0, Math.min(100, (1 - player.dashCooldown / maxCd) * 100));
            document.getElementById('dashBar').style.width = `${dashPct}%`;

            const safetyPct = Math.max(4, Math.min(100, Math.round((closestGap / 480) * 100)));
            const dangerBar = document.getElementById('dangerBar');
            const dangerLabel = document.getElementById('dangerLabel');
            const vignette = document.getElementById('dangerVignette');
            dangerBar.style.width = `${safetyPct}%`;

            if (safetyPct > 58) {
                dangerLabel.textContent = 'Veilig';
                dangerLabel.className = 'text-emerald-400';
                vignette.style.opacity = '0';
            } else if (safetyPct > 32) {
                dangerLabel.textContent = 'Dichtbij!';
                dangerLabel.className = 'text-amber-400';
                vignette.style.opacity = '0.25';
            } else {
                dangerLabel.textContent = 'VLAK ACHTER JE!';
                dangerLabel.className = 'text-red-400 animate-pulse';
                vignette.style.opacity = '0.85';
            }

            document.getElementById('badgeShield').classList.toggle('hidden', !player.shield);
            document.getElementById('badgeBoost').classList.toggle('hidden', player.boostTimer <= 0);
            document.getElementById('badgeSpring').classList.toggle('hidden', player.superJumpTimer <= 0);
            document.getElementById('badgeMagnet').classList.toggle('hidden', player.magnetTimer <= 0);
            document.getElementById('badgeSlow').classList.toggle('hidden', player.slowEnemiesTimer <= 0);
        }

        function updateAllCoinAndMetaUI() {
            document.getElementById('startCoinsDisplay').textContent = saveData.coins;
            document.getElementById('shopCoinsDisplay').textContent = saveData.coins;
            document.getElementById('gameOverTotalCoins').textContent = saveData.coins;
            document.getElementById('startHighscore').textContent = `${saveData.highscore} m`;
            document.getElementById('startActiveSkin').textContent = getEquippedOutfit().name;
            document.getElementById('teacherNameInput').value = saveData.teacherName;
            document.getElementById('janitorNameInput').value = saveData.janitorName;
        }

        function renderCampaignMap() {
            const container = document.getElementById('campaignLevels');
            const progress = document.getElementById('campaignProgressText');
            if (!container) return;
            const unlocked = Math.max(1, Math.min(20, saveData.campaignUnlockedLevel || 1));
            const clears = new Set(saveData.campaignClears || []);
            progress.textContent = `Route ${Math.min(20, unlocked)} / 20 vrij · ${clears.size} scholen ontsnapt`;
            container.innerHTML = '';
            CAMPAIGN_LEVELS.forEach((level) => {
                const isUnlocked = level.id <= unlocked;
                const cleared = clears.has(level.id);
                const card = document.createElement('button');
                card.type = 'button';
                card.className = `campaign-level${isUnlocked ? '' : ' is-locked'}${cleared ? ' is-cleared' : ''}`;
                card.style.setProperty('--level-sky', level.colors[0]);
                card.style.setProperty('--level-accent', level.colors[4]);
                card.setAttribute('aria-label', `${level.id}. ${level.title}, ${level.school}, ${level.theme}, ${level.difficulty}, ${level.segmentCount} zones${isUnlocked ? '' : ', vergrendeld'}`);
                card.disabled = !isUnlocked;
                card.dataset.level = String(level.id);
                card.innerHTML = `<span class="campaign-level__scene"><i>${level.icon}</i><small>${level.floorStyle.replaceAll('-', ' ')}</small><b>${cleared ? '✓ VRIJ' : isUnlocked ? 'OPEN' : '🔒'}</b></span><span class="campaign-level__meta"><span class="campaign-level__top"><b>LEVEL ${String(level.id).padStart(2, '0')}</b><span>${cleared ? '✦' : isUnlocked ? '↗' : '•'}</span></span><strong>${level.title}</strong><small class="campaign-level__school">${level.school}</small><span class="campaign-level__theme">${level.theme} · ${level.segmentCount} zones</span><span class="campaign-level__difficulty difficulty-${level.difficulty.toLowerCase()}">${level.difficulty}</span></span>`;
                if (isUnlocked) card.addEventListener('click', () => startCampaignLevel(level.id));
                container.appendChild(card);
            });
        }

        function openCampaignMap() {
            document.getElementById('startScreen').classList.add('hidden');
            document.getElementById('campaignScreen').classList.remove('hidden');
            document.getElementById('levelClearScreen').classList.add('hidden');
            renderCampaignMap();
        }

        function startCampaignLevel(levelId) {
            const level = CAMPAIGN_LEVELS.find((entry) => entry.id === Number(levelId));
            if (!level || level.id > (saveData.campaignUnlockedLevel || 1)) return;
            currentCampaignLevel = level;
            startNewGame('normal', level);
        }

        function completeCampaignLevel() {
            if (gameState !== 'PLAYING' || gameMode !== 'normal' || !currentCampaignLevel) return;
            gameState = 'LEVELCLEAR';
            const levelId = currentCampaignLevel.id;
            const firstClear = !saveData.campaignClears.includes(levelId);
            if (firstClear) saveData.campaignClears.push(levelId);
            const tierBonus = { Easy: 0, Medium: 25, Hard: 50, Extreme: 80, Hell: 120 }[currentCampaignLevel.difficulty] || 0;
            const reward = firstClear ? 90 + tierBonus + currentCampaignLevel.segmentCount * 4 : 0;
            saveData.coins += reward;
            saveData.campaignUnlockedLevel = Math.max(saveData.campaignUnlockedLevel || 1, Math.min(20, levelId + 1));
            persistSaveData();
            document.getElementById('finishDistance').textContent = `${Math.floor(distanceMeters)} m`;
            document.getElementById('finishCoins').textContent = String(runCoins);
            document.getElementById('finishReward').textContent = reward ? `+${reward} 🪙` : 'Al vrijgespeeld';
            document.getElementById('finishProgressText').textContent = `${levelId} / 20`;
            document.getElementById('finishProgressBar').style.width = `${levelId * 5}%`;
            document.getElementById('hud').classList.add('hidden');
            document.getElementById('mobileControls').classList.add('hidden');
            document.getElementById('levelClearTitle').textContent = `${currentCampaignLevel.title} gehaald!`;
            document.getElementById('levelClearSub').textContent = levelId < 20
                ? `${currentCampaignLevel.school} is achter je. Level ${levelId + 1} is nu vrij.`
                : 'Je bent ontsnapt uit alle 20 scholen. De ultieme Detention Dash-kampioen!';
            const next = document.getElementById('nextLevelBtn');
            next.textContent = levelId < 20 ? 'Volgende level →' : 'Bekijk de levelkaart';
            document.getElementById('levelClearScreen').classList.remove('hidden');
            updateAllCoinAndMetaUI();
        }

        function renderShopItems() {
            const container = document.getElementById('shopItemsContainer');
            container.innerHTML = '';

            if (activeShopTab === 'outfits') {
                availableOutfits().forEach(outfit => {
                    const unlocked = saveData.unlockedSkins.includes(outfit.id);
                    const equipped = saveData.equippedSkin === outfit.id;

                    const card = document.createElement('div');
                    card.className = `shop-skin-card rarity-${outfit.rarity || 'starter'} p-3.5 rounded-2xl border-2 flex flex-col justify-between gap-3 ${
                        equipped ? 'is-equipped bg-indigo-950/80 border-amber-400' : 'bg-slate-800 border-slate-700'
                    }`;

                    let btnHtml = '';
                    if (equipped) {
                        btnHtml = `<button disabled class="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs">✅ AANGETROKKEN</button>`;
                    } else if (unlocked) {
                        btnHtml = `<button data-equip="${outfit.id}" class="w-full py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs cursor-pointer">👕 Aantrekken</button>`;
                    } else {
                        const canAfford = saveData.coins >= outfit.price;
                        btnHtml = `<button data-buy-skin="${outfit.id}" ${canAfford ? '' : 'disabled'} class="w-full py-2 rounded-xl font-bold text-xs ${
                            canAfford ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer' : 'bg-slate-700 text-slate-400 opacity-60 cursor-not-allowed'
                        }">🪙 Koop (${outfit.price})</button>`;
                    }

                    card.innerHTML = `
                        <div class="shop-skin-card__body">
                            <div class="shop-skin-preview" style="--skin-color:${outfit.hoodie};--skin-dark:${outfit.hoodieDark || '#0f172a'}">${outfit.icon}</div>
                            <div class="shop-skin-copy">
                                <div class="shop-skin-copy__name">${outfit.name}</div>
                                <span class="rarity-pill rarity-pill--${outfit.rarity || 'starter'}">${RARITY_LABELS[outfit.rarity] || 'School edition'}</span>
                                <div class="shop-skin-copy__desc">${outfit.desc}</div>
                            </div>
                        </div>
                        ${btnHtml}
                    `;
                    container.appendChild(card);
                });
            } else if (activeShopTab === 'packs') {
                SKIN_PACKS.forEach((pack) => {
                    const eligible = PACK_SKINS.filter((skin) => pack.rarities.includes(skin.rarity) && !saveData.unlockedSkins.includes(skin.id));
                    const canAfford = saveData.coins >= pack.price && eligible.length > 0;
                    const previewSkins = PACK_SKINS.filter((skin) => pack.rarities.includes(skin.rarity)).slice(0, 4);
                    const card = document.createElement('article');
                    card.className = `pack-card pack-card--${pack.id}`;
                    card.innerHTML = `<div class="pack-card__top"><div class="pack-card__icon">${pack.icon}</div><span class="pack-card__count">${eligible.length} verrassingen over</span></div><h3>${pack.name}</h3><p>${pack.desc}</p><div class="pack-card__preview">${previewSkins.map((skin) => `<span title="${RARITY_LABELS[skin.rarity]}">${skin.icon}</span>`).join('')}</div><div class="pack-card__drop">Mogelijke zeldzaamheid: ${pack.rarities.map((rarity) => RARITY_LABELS[rarity]).join(' · ')}</div><button data-buy-pack="${pack.id}" ${canAfford ? '' : 'disabled'}>${eligible.length ? `🎁 Open pack · ${pack.price} 🪙` : '✅ Collectie compleet'}</button></article>`;
                    container.appendChild(card);
                });
            } else {
                UPGRADES.forEach(upg => {
                    const lvl = saveData.upgrades[upg.id] || 0;
                    const isMax = lvl >= upg.maxLevel;
                    const price = isMax ? 0 : upg.prices[lvl];
                    const canAfford = !isMax && saveData.coins >= price;

                    const card = document.createElement('div');
                    card.className = 'p-3.5 rounded-2xl border-2 bg-slate-800 border-slate-700 flex flex-col justify-between gap-3';

                    const btnHtml = isMax
                        ? `<button disabled class="w-full py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs">🌟 MAX LEVEL (${lvl}/${upg.maxLevel})</button>`
                        : `<button data-buy-upgrade="${upg.id}" ${canAfford ? '' : 'disabled'} class="w-full py-2 rounded-xl font-bold text-xs ${
                            canAfford ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer' : 'bg-slate-700 text-slate-400 opacity-60 cursor-not-allowed'
                        }">🪙 Upgrade naar Lvl ${lvl + 1} (${price})</button>`;

                    card.innerHTML = `
                        <div class="flex items-start gap-3">
                            <div class="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center text-2xl border border-slate-600 shrink-0">
                                ${upg.icon}
                            </div>
                            <div class="text-left">
                                <div class="font-bold text-white text-sm">${upg.name} <span class="text-amber-400 text-xs">(Lvl ${lvl}/${upg.maxLevel})</span></div>
                                <div class="text-[11px] text-slate-300 leading-snug">${upg.desc}</div>
                            </div>
                        </div>
                        ${btnHtml}
                    `;
                    container.appendChild(card);
                });
            }

            container.querySelectorAll('[data-equip]').forEach(btn => {
                btn.addEventListener('click', () => {
                    sfx.init();
                    saveData.equippedSkin = btn.getAttribute('data-equip');
                    persistSaveData();
                    sfx.playCoin();
                    updateAllCoinAndMetaUI();
                    renderShopItems();
                });
            });

            container.querySelectorAll('[data-buy-skin]').forEach(btn => {
                btn.addEventListener('click', () => {
                    sfx.init();
                    const skinId = btn.getAttribute('data-buy-skin');
                    const skin = availableOutfits().find(o => o.id === skinId);
                    if (skin && saveData.coins >= skin.price && !saveData.unlockedSkins.includes(skinId)) {
                        saveData.coins -= skin.price;
                        saveData.unlockedSkins.push(skinId);
                        saveData.equippedSkin = skinId;
                        persistSaveData();
                        sfx.playBuy();
                        updateAllCoinAndMetaUI();
                        renderShopItems();
                    }
                });
            });

            container.querySelectorAll('[data-buy-pack]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    sfx.init();
                    buySkinPack(btn.getAttribute('data-buy-pack'));
                });
            });

            container.querySelectorAll('[data-buy-upgrade]').forEach(btn => {
                btn.addEventListener('click', () => {
                    sfx.init();
                    const upgId = btn.getAttribute('data-buy-upgrade');
                    const upg = UPGRADES.find(u => u.id === upgId);
                    const lvl = saveData.upgrades[upgId] || 0;
                    if (upg && lvl < upg.maxLevel) {
                        const price = upg.prices[lvl];
                        if (saveData.coins >= price) {
                            saveData.coins -= price;
                            saveData.upgrades[upgId] = lvl + 1;
                            persistSaveData();
                            sfx.playBuy();
                            updateAllCoinAndMetaUI();
                            renderShopItems();
                        }
                    }
                });
            });
        }

        // ==========================================
        // 12. EVENT LISTENERS & MAIN LOOP
        // ==========================================
        function startNewGame(mode = gameMode, level = currentCampaignLevel) {
            gameMode = mode === 'normal' ? 'normal' : 'classic';
            currentCampaignLevel = gameMode === 'normal' ? (level || CAMPAIGN_LEVELS[0]) : null;
            sfx.init();
            const customTeacher = document.getElementById('teacherNameInput').value.trim();
            const customJanitor = document.getElementById('janitorNameInput').value.trim();
            saveData.teacherName = customTeacher || 'Meneer Van Dijk';
            saveData.janitorName = customJanitor || 'Conciërge Henk';
            persistSaveData();

            document.getElementById('startScreen').classList.add('hidden');
            document.getElementById('campaignScreen').classList.add('hidden');
            document.getElementById('levelClearScreen').classList.add('hidden');
            document.getElementById('gameOverScreen').classList.add('hidden');
            document.getElementById('shopModal').classList.add('hidden');
            document.getElementById('reinforcementBanner').classList.add('hidden');
            document.getElementById('hud').classList.remove('hidden');
            document.getElementById('mobileControls').classList.remove('hidden');

            initWorld();
            const levelLabel = document.getElementById('campaignHudLabel');
            if (gameMode === 'normal' && currentCampaignLevel) {
                levelLabel.textContent = `${currentCampaignLevel.icon} ${currentCampaignLevel.id}/20 · ${currentCampaignLevel.school} · ${currentCampaignLevel.difficulty}`;
                levelLabel.classList.remove('hidden');
            } else {
                levelLabel.classList.add('hidden');
            }
            gameState = 'PLAYING';
        }

        function toggleAudioMute() {
            sfx.init();
            const isMuted = sfx.toggleMute();
            document.getElementById('muteIcon').textContent = isMuted ? '🔇' : '🔊';
        }

        document.getElementById('startBtn').addEventListener('click', () => startNewGame('classic', null));
        document.getElementById('openCampaignBtn').addEventListener('click', openCampaignMap);
        document.getElementById('closeCampaignBtn').addEventListener('click', () => {
            document.getElementById('campaignScreen').classList.add('hidden');
            document.getElementById('startScreen').classList.remove('hidden');
        });
        document.getElementById('campaignBackBtn').addEventListener('click', () => {
            document.getElementById('campaignScreen').classList.add('hidden');
            document.getElementById('startScreen').classList.remove('hidden');
        });
        document.getElementById('restartBtn').addEventListener('click', () => startNewGame(gameMode, currentCampaignLevel));
        document.getElementById('nextLevelBtn').addEventListener('click', () => {
            if (currentCampaignLevel && currentCampaignLevel.id < 20) startCampaignLevel(currentCampaignLevel.id + 1);
            else { document.getElementById('levelClearScreen').classList.add('hidden'); openCampaignMap(); }
        });
        document.getElementById('replayLevelBtn').addEventListener('click', () => startNewGame('normal', currentCampaignLevel));
        document.getElementById('levelMapBtn').addEventListener('click', () => {
            document.getElementById('levelClearScreen').classList.add('hidden');
            openCampaignMap();
        });
        document.getElementById('muteBtn').addEventListener('click', toggleAudioMute);

        document.getElementById('changeTeacherBtn').addEventListener('click', () => {
            document.getElementById('gameOverScreen').classList.add('hidden');
            document.getElementById('startScreen').classList.remove('hidden');
            updateAllCoinAndMetaUI();
        });

        function openShop() {
            sfx.init();
            updateAllCoinAndMetaUI();
            document.getElementById('packReveal').classList.add('hidden');
            renderShopItems();
            document.getElementById('shopModal').classList.remove('hidden');
        }

        document.getElementById('openShopFromStartBtn').addEventListener('click', openShop);
        document.getElementById('openShopFromGameOverBtn').addEventListener('click', openShop);
        document.getElementById('closeShopBtn').addEventListener('click', () => {
            document.getElementById('shopModal').classList.add('hidden');
        });

        function selectShopTab(tab) {
            activeShopTab = tab;
            ['outfits', 'packs', 'upgrades'].forEach((name) => document.getElementById(`tab${name[0].toUpperCase()}${name.slice(1)}`).classList.toggle('is-active', name === tab));
            renderShopItems();
        }
        document.getElementById('tabOutfits').addEventListener('click', () => selectShopTab('outfits'));
        document.getElementById('tabPacks').addEventListener('click', () => selectShopTab('packs'));
        document.getElementById('tabUpgrades').addEventListener('click', () => selectShopTab('upgrades'));

        // Toetsenbord besturing
        window.addEventListener('keydown', (e) => {
            if (document.activeElement === document.getElementById('teacherNameInput') ||
                document.activeElement === document.getElementById('janitorNameInput')) return;

            if (e.code === 'KeyM' && !e.repeat) {
                toggleAudioMute();
                return;
            }

            if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
                e.preventDefault();
            }

            if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
            if (e.code === 'ArrowDown' || e.code === 'KeyS') {
                keys.down = true;
                setDucking(true);
            }

            if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
                triggerJump();
            }

            if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') && !e.repeat) {
                triggerDash();
            }
        });

        window.addEventListener('keyup', (e) => {
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
            if (e.code === 'ArrowDown' || e.code === 'KeyS') {
                keys.down = false;
                setDucking(false);
            }
        });

        // Touch knoppen voor mobiel
        function bindHoldButton(id, onDown, onUp) {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('touchstart', (e) => { e.preventDefault(); onDown(); }, { passive: false });
            el.addEventListener('touchend', (e) => { e.preventDefault(); onUp(); }, { passive: false });
            el.addEventListener('mousedown', onDown);
            el.addEventListener('mouseup', onUp);
        }

        bindHoldButton('touchLeftBtn', () => keys.left = true, () => keys.left = false);
        bindHoldButton('touchRightBtn', () => keys.right = true, () => keys.right = false);
        bindHoldButton('touchDuckBtn', () => setDucking(true), () => setDucking(false));

        document.getElementById('touchJumpBtn').addEventListener('touchstart', (e) => { e.preventDefault(); triggerJump(); }, { passive: false });
        document.getElementById('touchJumpBtn').addEventListener('click', triggerJump);

        document.getElementById('touchDashBtn').addEventListener('touchstart', (e) => { e.preventDefault(); triggerDash(); }, { passive: false });
        document.getElementById('touchDashBtn').addEventListener('click', triggerDash);

        window.__DETENTION_DASH__ = {
            levels: () => CAMPAIGN_LEVELS.map(({ id, title, school, theme, difficulty, floorStyle, layout }) => ({ id, title, school, theme, difficulty, floorStyle, segments: layout.length, route: layout.join('>') })),
            status: () => ({ mode: gameMode, state: gameState, level: currentCampaignLevel?.id || null, difficulty: currentCampaignLevel?.difficulty || null, playerX: player.x, triggerX: platforms.find((platform) => platform.type === 'gravityswitch')?.x ?? null, chunkIndex: campaignChunkIndex, chunks: currentCampaignLevel?.layout.length || 0, gravityZones: gravityZones.length, gravityInverted: player.gravityInverted, unlocked: saveData.campaignUnlockedLevel || 1, clears: (saveData.campaignClears || []).slice(), distance: distanceMeters, coins: saveData.coins, skinCount: PACK_SKINS.length, outfitCount: availableOutfits().length }),
            startClassic: () => startNewGame('classic', null),
            openCampaign: openCampaignMap,
            startLevel: startCampaignLevel,
            completeLevel: completeCampaignLevel,
            jump: triggerJump,
        };

        // Hoofd animatielus
        function gameLoop(timestamp) {
            if (!lastTime) lastTime = timestamp;
            const dt = Math.min(0.05, (timestamp - lastTime) / 1000);
            lastTime = timestamp;

            update(dt);
            draw();

            requestAnimationFrame(gameLoop);
        }

        window.onload = function () {
            resizeCanvas();
            initWorld();
            updateAllCoinAndMetaUI();
            requestAnimationFrame(gameLoop);
        };
