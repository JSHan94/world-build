## CSS Module Pattern

This project uses CSS Modules for styling instead of inline Tailwind classes. All styles should be separated into dedicated `.module.css` files.

### Usage Pattern

1. **Create CSS Module file** alongside the component:
   - For pages: `page.module.css`
   - For components: `{ComponentName}.module.css`

2. **Import and use styles**:
```tsx
import styles from './page.module.css';

export default function MyPage() {
  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Title</h1>
    </div>
  );
}
```

3. **Conditional classes**:
```tsx
<button className={`${styles.tab} ${isActive ? styles.tabActive : styles.tabInactive}`}>
  Tab
</button>
```

### Naming Conventions

- Use camelCase for class names: `container`, `navLink`, `itemCard`
- Use descriptive names: `loginButton`, `questIcon`, `locationCard`
- Group related styles: `tabActive`, `tabInactive`

### CSS Variables

Use CSS custom properties for theming (defined in globals.css):

```css
.container {
  background-color: var(--bg-dark);
  color: var(--text-light);
}
```

Available variables:
- `--bg-dark`, `--bg-light`, `--bg-card`
- `--text-dark`, `--text-light`, `--text-gray`
- `--primary-cyan`, `--primary-green`, `--primary-red`, `--primary-yellow`, `--primary-blue`, `--primary-purple`
- `--glow-cyan-*`, `--glow-green-*`, etc.

### Font Family

Use the `--font-dm-sans` variable for consistent typography:

```css
.title {
  font-family: var(--font-dm-sans);
}
```

## Best Practices

1. **Keep inline styles minimal** - Only use `style` prop for dynamic values (e.g., positions from data)
2. **No Tailwind classes in TSX** - All styling should be in `.module.css` files
3. **Organize by component** - Each component should have its own CSS module
4. **Use semantic class names** - Names should describe the element's purpose, not its appearance

---

## World App Integration

All World App / Worldcoin related code is centralized in the `src/world-app/` module.

### Official Documentation

World App documentation is available at: https://docs.world.org/

For LLM-optimized documentation, refer to the `llms.txt` file in the project root or access it at:
- https://docs.world.org/llms.txt

### Usage Guidelines

1. **All World App code must be in `src/world-app/`**
   - Never add World App related code outside this module
   - Keep API routes thin - logic should be in the module

2. **Import from the module**:
```tsx
// ✅ Correct - import from world-app module
import { walletAuth, auth } from '@/world-app/auth';
import { MiniKitProvider } from '@/world-app/providers';
import { verifyProof } from '@/world-app/api';

// ❌ Wrong - direct import from @worldcoin packages in app code
import { MiniKit } from '@worldcoin/minikit-js';
```

3. **API Routes should be thin wrappers**:
```tsx
// src/app/api/verify-proof/route.ts
import { verifyProof } from '@/world-app/api';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const request = await req.json();
  const result = await verifyProof(request);
  return NextResponse.json(result);
}
```

### Available Features

#### Authentication (`@/world-app/auth`)
- `walletAuth(redirectTo?)` - Initiate wallet authentication
- `auth` - NextAuth auth function for server-side session
- `signIn`, `signOut` - NextAuth sign in/out functions
- `handlers` - NextAuth route handlers

#### Providers (`@/world-app/providers`)
- `MiniKitProvider` - Wrap your app to enable MiniKit features

#### API Handlers (`@/world-app/api`)
- `verifyProof(request)` - Verify World ID proofs
- `initiatePayment()` - Generate payment reference IDs

### Key Documentation References

| Feature | Documentation |
|---------|---------------|
| MiniKit Setup | https://docs.world.org/mini-apps/quick-start/installing-minikit |
| Wallet Auth | https://docs.world.org/mini-apps/commands/wallet-auth |
| World ID Verify | https://docs.world.org/mini-apps/commands/verify |
| Payments | https://docs.world.org/mini-apps/commands/pay |
| Send Transaction | https://docs.world.org/mini-apps/commands/send-transaction |

### Environment Variables

Required environment variables for World App:

```env
NEXT_PUBLIC_APP_ID=app_...      # Your World App ID
NEXTAUTH_SECRET=...              # NextAuth secret for JWT signing
HMAC_SECRET_KEY=...              # Secret for nonce HMAC signing
```
