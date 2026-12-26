Social City | local preview

Start with Social-City.bat and use http://127.0.0.1:18847.
First run installs dependencies (bun install), then builds the app into dist/.
The app opens in design-preview mode on mock data: no engine, no real chats or profiles.
Screens: ?screen=messenger|forum|profiles|settings|you  &theme=vertep|dark|light  &lang=en|uk
Concept boards (when docs/concepts/ exists): http://127.0.0.1:18847/concepts/
Stop with Ctrl+C in the console, or Stop-Social-City.bat (it checks the instance against .city-preview.lock).
The preview needs Bun. Restart it to rebuild after code changes.
