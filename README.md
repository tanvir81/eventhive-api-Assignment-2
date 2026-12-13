### eventhive Folder And File Structure

```text
├── README.md
├── package.json
├── tsconfig.json
├── .env.example
└── src/
    ├── app.ts
    ├── server.ts
    ├── config/
    │   └── index.ts
    ├── db/
    │   └── index.ts
    ├── middleware/
    │   ├── auth.middleware.ts
    │   ├── error.middleware.ts
    │   └── index.d.ts
    ├── types/
    │   └── index.ts
    ├── utils/
    │   ├── AppError.ts
    │   └── sendResponse.ts
    └── modules/
        ├── auth/
        │   ├── auth.interface.ts
        │   ├── auth.route.ts
        │   ├── auth.controller.ts
        │   └── auth.service.ts
        ├── event/
        │   ├── event.interface.ts
        │   ├── event.route.ts
        │   ├── event.controller.ts
        │   └── event.service.ts
        └── booking/
            ├── bookings.interface.ts
            ├── booking.route.ts
            ├── booking.controller.ts
            └── booking.service.ts
```
