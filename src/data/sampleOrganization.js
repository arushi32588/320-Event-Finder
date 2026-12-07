// Sample organization until the backend has GET /api/organizers/:id
// organizer: who they are; events: everything they host (any date)

export const sampleOrganization = {
  organizer: {
    id: "sample",
    organizationName: "Amherst Jazz Collective",
    description:
      "A volunteer group running free live jazz nights and open jam sessions around downtown Amherst.",
    website: "https://amherstjazz.example.org",
    contactEmail: "hello@amherstjazz.example.org",
    address: "35 S Pleasant St, Amherst, MA",
    verified: true,
    memberSince: "2026-09-12T18:30:00Z",
  },
  events: [
    {
      id: "s-1",
      title: "Jazz on the Common",
      startsAt: "2099-06-06T23:00:00Z",
      location: "Amherst Town Common",
      price: "Free",
    },
    {
      id: "s-2",
      title: "Open Jam Night",
      startsAt: "2099-07-10T00:00:00Z",
      location: "Amherst Brewing Company",
      price: "$5.00",
    },
    {
      id: "s-3",
      title: "Winter Concert",
      startsAt: "2026-02-14T00:00:00Z",
      location: "Bezanson Recital Hall",
      price: "Free",
    },
  ],
};
