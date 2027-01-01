# GeoFS 737 NG Startup

A beginner-friendly Boeing 737 NG overhead panel add-on for [GeoFS](https://www.geo-fs.com). Take the aircraft from cold & dark to ready to taxi, and shut it down again.

You don’t need to know anything about Boeing aircraft. The checklist tells you what to do.

## Features

- Image-based overhead panel with switches and warning lights
- Start with the **APU** or with **external power**
- **Full shutdown** or **short turnaround**
- Checklist divided into phases, ticked off automatically
- **More info** on every step: which switch, where it is and why
- **SHOW ME** marks the switch you need
- Engines start and stop in GeoFS
- The panel remembers where you are when you close it

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser. In Chrome or Edge you may also need to turn on **Allow User Scripts** in the extension settings.
2. Open [`main.js`](main.js) and copy the whole file.
3. In Tampermonkey, choose **Create a new script**, delete everything, paste and save.
4. Reload GeoFS.

## How to use

1. Select a Boeing 737 in GeoFS and park on the ground.
2. Click **737 OVERHEAD** in the menu bar at the bottom.
3. Choose **With APU** or **With EXT PWR**.
4. Follow the checklist from top to bottom. Click the switches on the panel.
5. If you get stuck, press **More info** on the current step.
6. With external power, use the **GROUND** tab to connect and disconnect.
7. When you see **READY TO TAXI**, go flying.
8. After landing and parking, press **SHUTDOWN…** under the panel and choose how to shut down.

Some steps take a little while (APU start, IRS alignment, engine start). The panel is locked until they are done.

**RESET** starts over from the beginning. Changing aircraft or reloading the page also resets the panel.

## Good to know

- The procedures are **simplified** to fit the switches on this panel. They are for simulator use only, not for real flight training.
- Switching off the engines may stop both at once.

## Credits

Made by [TurboTraktor24](https://github.com/TurboTraktor24).
        @TT24 Aviation

This is a fan project and is not affiliated with Boeing or GeoFS.
