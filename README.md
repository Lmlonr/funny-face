# homework-funny-face

A photo booth and show system for events. Guests take photos with their phones. The photos appear on a big screen (the showroom) in real time and circle in an orbit. When the show starts, a finale plays like movie credits: each photo gets a random meme filter.

Built with Bun, React and MediaPipe (Google's face detection model).

## Live demo

**https://test.arkhe.build** (works only while the host computer is running the server)

- Phone: https://test.arkhe.build/funny (or scan the QR code on the showroom)
- Big screen: https://test.arkhe.build/showroom
- Admin: https://test.arkhe.build/admin (password protected)

## Pages

| Path | What it does |
| --- | --- |
| `/funny` | Welcome page with emojis ("Welcome to FUNNY FACE"); "YES" leads to `/camera`. `/` and the QR code open this page |
| `/camera` | Take a photo with your phone (preview without filters) |
| `/showroom` | Big screen: photos arrive live, take the stage one by one, and circle in orbit. "Start" begins the show (asks for confirmation twice) |
| `/admin` | Turn the QR code screen on/off, connected devices, photo count, delete all photos |

## Running

```bash
bun install
bun dev
```

The server runs at `http://localhost:3000`.

The phone camera only works over HTTPS, so phones connect through a tunnel (for example Cloudflare Tunnel or ngrok). There are three ways to make the QR code show the tunnel address:

- Put it in a `.env` file in the project root (recommended):

  ```
  PUBLIC_URL=https://<tunnel-address>
  ```

  The server re-reads `.env` on every request, so when the tunnel address changes you only need to edit this file and refresh the showroom. No restart needed. `.env` is not committed to git.
- Or start the server with the tunnel address:

  ```bash
  PUBLIC_URL=https://<tunnel-address> bun dev
  ```

- Or open the showroom from the tunnel address. Without `PUBLIC_URL`, the QR code uses the address the showroom was opened from.

### Admin password

Set a password for the admin page in `.env`:

```
ADMIN_PASSWORD=<your-password>
```

The admin page asks for it before connecting, and the server rejects admin connections without it. If `ADMIN_PASSWORD` is not set, the admin page is open to anyone who can reach the server.

## How it works

- Photos are saved to the `photos/` folder as `1.jpg`, `2.jpg`, … This folder is not committed to git.
- At most 60 photos are accepted. When the photo count reaches 30, everything on the screen scatters once. The rotation speed also reaches full speed at 30 photos.
- The show runs in this order:
  1. The photos stop, turn white and become stars.
  2. The camera moves down: "You are the star." … "But not today."
  3. For each person, the photo and a meme appear to merge, and the filtered photo comes out.
  4. The credits and the end screen appear.

## Adding a new filter

Filters live in [`src/filter.ts`](src/filter.ts). Each filter has two parts: a `draw` function that draws on the face, and a meme image it resembles.

1. Put the meme image in `src/memes/`. The server serves it at `/memes/<file name>`.
2. Write a `draw` function that draws on the face. Examples: `drawClown`, `drawPoliteCat`.
3. Add it to the `FILTERS` list as `{ id, name, meme, draw }`.

Filters are dealt without repeats: the same filter does not come up again until every filter has been used once.

## Files

- `src/index.ts`: server (photo upload, WebSocket, admin commands)
- `src/showroom.tsx`, `src/physics.ts`: big screen and orbit physics
- `src/cinema.tsx`: the show and credits
- `src/filter.ts`, `src/memes/`: filters and meme images
- `src/camera.tsx`, `src/admin.tsx`: phone and admin pages
