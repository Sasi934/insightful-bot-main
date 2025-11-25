# Chatbot for Tableau Dashboards

An AI-powered Tableau Dashboard Extension that enables natural language querying of dashboard data.

## 🚀 Features

- **Natural Language Queries**: Ask questions about your Tableau data in plain English
- **Rule-Based NLP**: Built-in parser for common data questions (no AI required)
- **Optional AI Mode**: Integrate OpenAI GPT-4o-mini for advanced insights
- **Secure**: API keys stored in sessionStorage only
- **Interactive Charts**: Visualize data with Chart.js
- **Modern UI**: Clean, responsive chat interface

## 📁 Project Structure

```
/
├── public/
│   └── manifest.trex          # Tableau extension manifest
├── src/
│   ├── pages/
│   │   ├── Index.tsx          # Main entry point
│   │   └── TableauExtension.tsx  # Extension component
│   ├── components/ui/         # Shadcn UI components
│   ├── index.css             # Design system
│   └── main.tsx              # App initialization
└── index.html                # Loads Tableau API & Chart.js
```

## 🛠️ Installation & Setup

### Prerequisites
- Node.js & npm installed
- Tableau Desktop or Tableau Server access

### Local Development

1. **Clone and Install**
```bash
git clone <YOUR_GIT_URL>
cd chatbot-tableau-extension
npm install
```

2. **Start Development Server**
```bash
npm run dev
```
Server runs at `http://localhost:8080`

3. **Add Extension to Tableau**
   - Open Tableau Desktop
   - Create/open a dashboard
   - Objects → Extension
   - Select `public/manifest.trex`
   - Allow access to dashboard data

## 🎯 Usage

### Rule-Based Mode (Default)
No API key needed. The chatbot uses built-in NLP to answer:
- "What is the total sales?"
- "Show me average profit"
- "How many records are there?"

### AI Mode (Optional)
1. Click the **Settings** icon (⚙️)
2. Enter your OpenAI API key
3. Click **Save Settings**
4. AI mode is now active for advanced insights

**Get OpenAI API Key**: https://platform.openai.com/api-keys

## 🔒 Security

- API keys stored in `sessionStorage` only (never persisted)
- No data sent externally in rule-based mode
- AI mode requires explicit user consent and API key

## 🧪 Example Queries

**Rule-Based:**
- "What is the sum of sales?"
- "Show average profit"
- "Count the records"

**AI-Enhanced (with API key):**
- "What are the top 3 regions by revenue?"
- "Explain the trend in customer satisfaction"
- "Which product category has the best margins?"

## 📊 Tableau Extensions API

The extension uses:
- `tableau.extensions.initializeAsync()` - Initialize connection
- `dashboard.worksheets` - Access worksheet data
- `worksheet.getSummaryDataAsync()` - Fetch aggregated data

## 🎨 Tech Stack

- **Frontend**: React, TypeScript, Tailwind CSS
- **UI Components**: Shadcn UI
- **Charting**: Chart.js
- **Tableau**: Extensions API v1.10.0
- **AI**: OpenAI GPT-4o-mini (optional)

## 🐛 Troubleshooting

**Extension won't load:**
- Ensure dev server is running on port 8080
- Check manifest.trex has correct URL
- Verify Tableau Extensions API loaded in browser console

**No data displayed:**
- Ensure dashboard worksheets contain data
- Check browser console for errors
- Verify extension has "full data" permissions

**AI mode not working:**
- Verify API key is correct
- Check browser console for API errors
- Ensure you have OpenAI credits

## 📝 License

MIT License - feel free to use and modify!

## 🤝 Contributing

Issues and pull requests welcome!

---

Built with ❤️ using Lovable
