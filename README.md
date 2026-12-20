# WIRED Cafe

Counter register for WIRED Cafe. Customers pay at the counter and pick up at the counter. Dine-in and takeaway are the same sale, because the cafe uses disposable utensils.

The register is deliberately smaller than a full restaurant platform. It does not take delivery orders, table reservations, kitchen screens, rider tracking, loyalty, or online menus.

## What it does

- **Counter.** A barista builds one ticket, can write the customer's name, applies a coffee discount and a food discount separately, and takes cash or card. A held ticket can be opened again, changed, and saved with **Save changes**. That keeps the same held ticket. After payment the ticket is done and is not edited. The ticket number is called for pickup. Search finds an item by its name or category, across the whole menu. Every coffee is hot or iced. Hot uses an 8 oz cup. Iced uses a 12 oz cup, then cubed or blended. Sugar is written on the cup. An extra shot is Rs 100.
- **Receipt.** After payment, print the black-and-white slip. The roll is 80 mm. The slip stays inside 78 mm, and the Black Copper BC-87AC prints 72 mm wide, so the printed slip is 72 mm. The roll is continuous, so the length grows with the order. A short ticket is about 12 to 18 cm. Use 80 mm rolls, not 58 mm. Open the register with `open-register.bat` so Print receipt goes straight to the default printer.
- **Day sales.** Tickets stay saved after the bill is printed. Open Tickets, Today, or Reports and press **Print day sales** for the company record. It lists who punched each ticket, the time, the order, the payment, and the total, then the day’s cash, card, voids, and net sales.
- **Customer screen.** The HDMI display faces the customer. Press Customer screen once and leave that window open. It fills the second monitor with the live order, the customer name, the amount due, the change, and then the pickup number. Between orders it shows the WIRED sign. It follows the register on the same computer.
- **Cash.** Enter the cash received. The register shows the change, then the receipt can be printed. Card sales do not need a cash count.
- **Petty cash.** A petty box, separate from the drawer, with money in, money out, a category, and a note.
- **Vendor deals.** Each item has a purchase price and a sale price. After a discount, the vendor’s share of what is left is purchase ÷ sale, and the owner keeps the rest. A category percentage is only used when an item has no purchase price. A paid ticket stores that split.
- **Stock.** Cups are first-class: a coffee recipe that uses one cup reduces the cup count by one. A barista or an owner can add a vendor item, such as a Bikkie or a water bottle, receive a delivery, record waste, and save a shelf count. If that stock item is sold as a menu item, each sale reduces the count by one. Sales still go through if the count hits zero.
- **People.** The first setup creates five logins: developer, superadmin, and three baristas. A developer manages every login and the activity log. A superadmin runs the menu, deals, and reports. A barista runs the counter, tickets, petty cash, and stock.

Coffee follows the board: Coffee, Flavoured Coffee, Matcha, and Speciality Brews, at the sale prices on the menu. Those drinks have no purchase price yet, so the sale stays with the cafe until one is added. Food is loaded for Hot Breads Bakery, Baked Spot Brownies, Bikkie cookies, Deli051, Toast Trap, The Secret Kitchen, and Chef Next Door, each with its purchase price and sale price. Sample 10% discounts are on so the counter can be tried.

The cafe opens this site in Chrome. Vercel hosts the register. Neon holds the sales, passwords, menu, and stock. Do this on your laptop.

## 1. Create the Neon database

On [Neon](https://neon.tech), create a project. In the connection box, choose the **direct** connection, the host that does not contain `-pooler`. Copy the string. It starts with `postgresql://` and includes `sslmode=require`.

## 2. Put the code on GitHub

Unzip `wired-cafe.zip`. Upload the files inside it, including the folders. GitHub has to receive the project, not the zip as one file.

From the unzipped folder:

```bash
git init
git add .
git commit -m "Add the WIRED Cafe register."
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

Leave out `node_modules`, `.next`, `.pglite`, and `.env`. `.gitignore` already does that. The Neon string stays in Vercel, not in the repository.

## 3. Deploy on Vercel

On [Vercel](https://vercel.com), choose **Add New → Project** and import that GitHub repository. The framework is Next.js.

Before the first deploy, add an environment variable:

- Name: `DATABASE_URL`
- Value: the Neon direct connection string

Leave it available to Production, Preview, and the build. Deploy. The build creates the tables and loads the menu.

After the deploy, open the Vercel project, then Settings, then Functions. The region should be Singapore (`sin1`), next to the Neon database. If it still says Washington (`iad1`), the counter will wait on every tap. Redeploy after this zip is on GitHub.

## 4. Open it at the cafe

On the cafe computer, set the Black Copper BC-87AC as the Windows default printer. In the printer preferences, use an 80 mm roll and set margins to none. Close every Chrome window, then open `open-register.bat`. That opens the register so **Print receipt** prints straight away, with no print window. If Chrome was already open, the print window still appears. The Wi-Fi dongle stays connected. The first visit is setup. Choose the five passwords there. None are stored in the source.

When the register opens and the HDMI screen is connected, the customer screen opens on that second display. The first time, allow the popup, and allow Chrome to see the screens. If Chrome blocks the window, tap once. After that, opening the register opens the customer screen on the HDMI display. Leave it open. The touch screen stays the register. Between orders the HDMI screen shows the WIRED sign. During a sale it shows the order, the amount due, and the change, then the pickup number. **Customer screen** opens it again if that window was closed.

## Try it on a laptop

Node.js 20 or newer. `npm run dev` uses a file database in `.pglite/` and ignores `DATABASE_URL`. Times and business days use Islamabad time.
