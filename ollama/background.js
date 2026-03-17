chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "solveWithOllama",
    title: "Solve with Local Ollama",
    contexts: ["selection"]
  });
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === "run-solver") {
    // 1. Get the current active tab
    //const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    try {
      // 2. Get selected text from the page
      const injection = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => window.getSelection().toString()
      });

      const selectedText = injection[0].result;
      if (!selectedText) {
        console.warn("No text selected!");
        return;
      }

      // 3. Fetch solution from your Ollama/Kimi function
      const solution = await fetchOllamaSolution(selectedText);

      // 4. Inject the copy command into the webpage
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (textToCopy) => {
          // Inside this function, 'document' IS DEFINED
          try {
            const textArea = document.createElement("textarea");
            textArea.value = textToCopy;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            alert("");//alert("Solution copied to clipboard!");
          } catch (err) {
            console.error("Copy failed:", err);
          }
        },
        args: [solution]
      });

    } catch (error) {
      console.error("Error in shortcut execution:", error);
    }
  }
});


chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "solveWithOllama") {
    try {
      const solution = await fetchOllamaSolution(info.selectionText);
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (text) => alert("Ollama Solution:\n\n" + text),
        args: [solution]
      });
    } catch (error) {
      console.error("Ollama Error:", error);
    }
  }
});

async function fetchOllamaSolution(text) {
  const response = await fetch("http://localhost:11434/api/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json" // Add this line
    },
    body: JSON.stringify({
      model: "kimi-k2.5:cloud", 
      prompt: "Solve this code problem concisely using c# dotnet and azure: " + text,
      stream: false
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Ollama Error ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  return data.response;
}
//$env:OLLAMA_ORIGINS="chrome-extension://*"; ollama serve

