// The business help topics: shown on the help page and given to InnovAI so its support
// answers match what the app really does.
export const HELP_TOPICS = [
  {
    title: "Calendar & appointments",
    items: [
      ["Add a booking", "On Agenda, tap +. Pick or type the client, the service, the day and the time. The calendar refuses times that are already taken."],
      ["Confirm an online request", "New online requests show on the bell and the clipboard button. Open one and tap Confirm. Turn on automatic confirmation under Settings › Online booking."],
      ["Move or cancel", "Tap the booking, then Reschedule or Cancel booking. A cancelled time becomes free for others to book."],
      ["Send a reminder", "Open a confirmed booking and tap Text reminder or Email reminder. Automatic reminders are part of the Advanced plan."],
    ],
  },
  {
    title: "Clients",
    items: [
      ["Add a client", "On Clients, tap New client. Tick “Agreed to marketing messages” only if the client said yes."],
      ["Groups", "Clients are grouped by stage (lead, customer, regular, lapsed) and by any tags you add."],
      ["Notes and history", "Open a client and tap Show under History to read and add notes, calls and visits."],
    ],
  },
  {
    title: "Getting paid",
    items: [
      ["Take a card payment", "On Get paid, add the items, then Charge card. The client scans the QR code (or you open the page on your phone) and pays by card, Apple Pay or Google Pay."],
      ["Cash", "Tap Cash. The sale is added to your books as income straight away."],
      ["Payouts", "Card payments go to your bank through your own payment account. Set it up under Settings › Payments & checkout."],
    ],
  },
  {
    title: "Growing & your page",
    items: [
      ["Get more bookings", "Publish your page, then put its link on Google, Instagram and Facebook. Share it from Marketing or Profile."],
      ["Portfolio", "On Business, tap Upload photos. Photos show on your public page."],
      ["Growth levels", "Profile › level card lists the next steps that bring in more clients."],
    ],
  },
];

// What clients can do, for the assistant's answers to them.
export const CLIENT_HELP = [
  ["Book", "Find a business on Explore (or ask InnovAI), pick a service, a time, then Book now or Request booking. Some businesses confirm each request."],
  ["Deposit", "Some businesses ask a deposit. When it is optional you can pick Pay at the visit. A deposit counts toward the price."],
  ["Change or cancel", "Open Bookings, tap the booking, then Reschedule or Cancel. Late cancellations may not be possible online: call the business."],
  ["Refund of a deposit", "A deposit is refunded when the business cancels, or when you cancel before the business's cut-off."],
  ["Reviews", "After a visit you can rate it from Bookings. Only reviews you agree to publish can be shown on the business's page."],
  ["Account", "Profile lets you change your name, phone, notifications and sign out. Account deletion is under Profile too."],
];