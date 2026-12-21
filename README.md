# SaaS

A collection of self-contained SaaS products. Each product lives in its own top-level folder and is
independently runnable, deployable, and documented.

## Projects

| Project | What it does | Stack | Status |
|---------|--------------|-------|--------|
| [**jobnudge**](jobnudge/) | Automated payment chasing + review collection for small field-service businesses | Node.js, Express, SQLite | v1 — running |
| [**facturi**](facturi/) | Devis/facture + WhatsApp payment reminders for Moroccan artisans & auto-entrepreneurs (MAD, FR/AR, ICE/IF/TVA) | Node.js, Express, SQLite | v1 — running |
| [**360view**](360view/) | Short-stay property management platform with 360° virtual tours, bookings, pricing & agency dashboard | Next.js 16, React 19, Tailwind v4, node:sqlite | v1 — initial |

## Layout

```
SaaS/
├── README.md      ← you are here (repo index)
├── LICENSE        ← MIT, applies repo-wide
├── .gitignore
├── jobnudge/      ← product 1 (field-service receivables)
│   ├── README.md  ← product-specific setup, deploy, go-to-market
│   ├── package.json
│   ├── src/
│   ├── views/
│   └── ...
└── facturi/       ← product 2 (Morocco devis/facture + reminders)
    ├── README.md
    ├── package.json
    ├── src/
    ├── views/
    └── ...
```

Each product folder carries its own `package.json`, dependencies, Dockerfile, and deploy config —
so projects don't interfere with each other and can be released on their own schedule.

## Adding a new project

1. Create a folder at the repo root: `mkdir <project-name>`
2. Add the project's code plus its own `README.md` (setup + deploy instructions)
3. Add a row to the **Projects** table above
4. Commit and push

## License

[MIT](LICENSE)
