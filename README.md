# Link Multiplier

A premium, modern web utility built with React, Vite, and Tailwind CSS designed to batch-open links while mitigating browser popup blocker restrictions.

## Key Features

1. **Unique Click Identifiers (`click_id`)**:
   - For every link opened in the batch, the app appends a cryptographically unique `?click_id=<uuid>` query parameter.
   - This ensures downstream web analytics and click trackers count each visit individually.

2. **Smart Delay**:
   - Introduce customizable randomized delays (e.g. 0.1s to 2.0s) between tab openings to simulate human navigation.
   - *Note:* Enabling delayed opening requires you to configure your browser to "Always allow popups" for this site.

3. **Batch Operations**:
   - Group links into manageable batches (e.g., 5, 10, 20, or 50 per click) so your browser stays responsive.

4. **Console Log & Interactive Queue**:
   - Inspect all unique URLs before opening them.
   - Click any item card in the queue to copy its unique URL directly to your clipboard.
