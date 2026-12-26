# Squad Beacon design direction

Help someone answer three questions at a glance. Who’s free? What could we do? How do I join or start it?

## Design for the next tap

- Give every first visit a useful exit. A guest can browse, a new member can explore or take the tour, and someone coming back sees their own plans. Keep dismissal reachable with the keyboard and one thumb.
- Use one invitation per empty section. The schedule owns the empty schedule prompt. Chats owns one compose action beside search. Keep these actions in the same place when data refreshes.
- Use accent color for the next step and muted rose for Cancel. In a destructive confirmation, keep Cancel neutral and reserve red for the destructive choice. Never rely on color alone.
- Check both the painted size and the interactive area. Count labels can stay visually small. Test their edges, the attribution links, and the space above the raised Create button at phone widths.

- Start with what someone came to see. On mobile, show useful content before a stack of controls or a tutorial. Give creation a consistent home in the header and keep secondary tools together.
- A preview should help someone recognize the item. Show actual itinerary stops when permitted. Skip unexplained counts, repeated metadata and tips that restate a populated screen.
- For prompts, ask for one decision at a time. Say what will change, name the action and provide a clear way back. Check the first screen at 320 pixels and with larger text.

- Lead with the person, plan or place. Give the main action a short verb and a visible label. Use familiar icons for supporting actions, with accessible names.
- Start each screen by sketching the shortest path from intent to action. Remove repeated headings, empty tools, stacked cards and filler descriptions. Use one clear focal point, aligned type and open space.
- Draw on the look of a modern navigation instrument. Use crisp lines, small precise glyphs, a restrained glow around live signals and one strong accent per action. Preserve contrast in daylight and at night. Respect reduced motion.
- Keep status and identity distinct. A turquoise spark is an idea, a Ping asks for interest, and a Beacon represents a plan. Pair color with shape or words.
- Use familiar language. Prefer “Start a plan” over “Configure this suggested activity”. Keep detail available when someone asks for it.

## The map is the workspace

Tap a spark → zoom closer → preview the activity at the pin → start a draft. Keep the place and time up to the host. Shuffle changes the activity in place. Closing the card leaves the camera where the user put it.

- Preserve real plans and people first. Suppress overlapping suggestions and exclude them from real cluster counts. Avoid implying attendance, venue availability or permission to meet.
- Generate only on an explicit Ideas tap. Keep the same city and activity until shuffle or Clear ideas. Use populated-place anchors only. Panning and zooming reveal the saved batch. Never invent a venue, route or meeting point. Respect searches, filters, focused plans and place picking.
- Keep the preview attached to its marker. Use one clear next step. Keep controls reachable above the tab bar, away from floating controls and within safe areas.

## Before shipping

Check signed-out and signed-in use, light and dark, 320 px and larger phones, long titles, keyboard dismissal, screen reader names, large text and slow networks. Aim for 44–48 point touch targets around smaller artwork. Verify a tap changes the intended state once, a dismissal really dismisses, and a draft survives sign-in.

## Research behind these choices

[Google Maps collision priorities](https://developers.google.com/maps/documentation/javascript/examples/marker-collision-management) inform when to hide secondary pins. [Zoom-dependent clustering](https://developers.google.com/maps/documentation/javascript/marker-clustering) keeps dense maps readable. [Nielsen Norman Group on icon usability](https://www.nngroup.com/articles/icon-usability/) informs action labels. [WCAG target sizing](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) explains the minimum and spacing exceptions. Our larger mobile target is a product choice.
