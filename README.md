# TravelSwipe - Tinder-Style Travel Planner

Swipe right on places you want to visit. Get an optimized travel route.

## Project Structure

```
travel-swipe/
├── client/                 # React Frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── SwipeCard.jsx      # The swipeable place card
│   │   │   └── FilterPanel.jsx    # Filters (category, budget, time)
│   │   ├── hooks/
│   │   │   └── useSwipe.js        # Touch/mouse swipe logic
│   │   ├── pages/
│   │   │   ├── CitySelector.jsx   # Step 1: Pick a city
│   │   │   ├── SwipeView.jsx      # Step 2: Swipe places
│   │   │   └── RouteView.jsx      # Step 3: See your route
│   │   ├── App.jsx                # Main app + screen navigation
│   │   ├── main.jsx               # React entry point
│   │   └── index.css              # Tailwind + custom animations
│   ├── index.html
│   ├── vite.config.js             # Vite config + API proxy
│   ├── tailwind.config.js
│   └── package.json
├── server/                 # Express Backend
│   ├── data/
│   │   ├── cities.json            # 6 cities with images
│   │   └── places.json            # 28 places with details
│   ├── routes/
│   │   ├── places.js              # GET places + filters
│   │   └── route.js               # POST generate optimized route
│   ├── ai-prompts.js              # Ready-to-use AI prompt templates
│   ├── server.js                  # Express entry point
│   └── package.json
├── package.json            # Root: runs both client + server
└── README.md
```

## Setup (Step by Step)

### Prerequisites
- **Node.js** (v18+): https://nodejs.org
- **VS Code**: https://code.visualstudio.com

### Step 1: Open in VS Code
1. Open VS Code
2. File > Open Folder > select this project folder
3. Open terminal: `Ctrl + `` (backtick)

### Step 2: Install Dependencies
Run this ONE command in the terminal:
```bash
npm run install:all
```
This installs packages for root, client, AND server.

### Step 3: Start the App
```bash
npm run dev
```
This starts:
- Backend API at **http://localhost:3001**
- Frontend at **http://localhost:5173** (opens in browser)

### Step 4: Use the App
1. Pick a city (e.g., Istanbul)
2. Swipe RIGHT to like, LEFT to skip (or use the buttons)
3. Tap the map icon to see your route early
4. After all cards, your optimized route appears!

## API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| GET | `/api/places/cities` | List all cities |
| GET | `/api/places/:cityId` | Get places (with ?category, ?maxPrice, ?tags filters) |
| GET | `/api/places/:cityId/categories` | Available categories |
| POST | `/api/route/generate` | Generate optimized route from liked place IDs |
| GET | `/api/health` | Server health check |

### Example: Generate Route
```bash
curl -X POST http://localhost:3001/api/route/generate \
  -H "Content-Type: application/json" \
  -d '{"likedPlaceIds": [1, 3, 5, 6], "startTime": "09:00", "maxHours": 8}'
```

## Adding AI Integration (Optional)

See `server/ai-prompts.js` for 5 ready-to-use prompt templates:
1. **Recommendations** - Suggest places based on user's likes
2. **Route Planning** - AI-optimized route with reasoning
3. **Travel Tips** - Local insider tips
4. **Descriptions** - Generate engaging card text
5. **Budget Estimator** - Cost breakdown by category

To enable:
```bash
npm install @anthropic-ai/sdk   # in /server
```
Then use the prompts from `ai-prompts.js` with the Claude API.

## Customizing

### Add a New City
1. Add city object to `server/data/cities.json`
2. Add places with matching `cityId` to `server/data/places.json`

### Change Colors
Edit `client/tailwind.config.js`:
```js
colors: {
  primary: '#6C63FF',   // Main purple
  secondary: '#FF6584', // Skip/nope red
  accent: '#43E97B',    // Like/success green
  dark: '#1A1A2E',      // Background
}
```

## Tech Stack
- **Frontend**: React 18 + Vite + Tailwind CSS
- **Backend**: Express.js
- **Data**: JSON files (easy to swap for any database)
- **Swipe**: Custom touch/mouse gesture handler (zero extra libs)
- **Route Optimization**: Nearest-neighbor algorithm with time scheduling
