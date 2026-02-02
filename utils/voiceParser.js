import axios from 'axios';

const GEMINI_API_KEY = 'AIzaSyBIY2s-MoV0o0iQbvxFeZdZBheV2ShcJJA';
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

/**
 * Parse multi-language voice/text input into structured bill items
 * Uses Google Gemini API for natural language understanding
 * @param {string} input - User's voice/text input (Gujarati/Hindi/English)
 * @returns {Promise<{success: boolean, items?: Array, error?: string}>}
 * 
 * Example Input: "25 valu 5 meter, 20 valu સાડા બે meter"
 * Example Output: [{price: 25, quantity: 5, unit: 'meter'}, {price: 20, quantity: 2.5, unit: 'meter'}]
 */
export const parseVoiceInput = async (input) => {
  try {
    if (!input || input.trim().length === 0) {
      return { success: false, error: 'Empty input' };
    }

    const systemPrompt = `You are an intelligent multi-language bill parser for a fabric shop in India.
Users speak in GUJARATI, HINDI, or ENGLISH (or mix of all three).

🔢 NUMBER RECOGNITION (All Languages):

GUJARATI NUMBERS:
- એક/ek = 1, બે/be = 2, ત્રણ/tran = 3, ચાર/char = 4, પાંચ/panch = 5
- છ/chha = 6, સાત/saat = 7, આઠ/aath = 8, નવ/nav = 9, દસ/das = 10
- પચ્ચીસ/pachchis = 25, પચાસ/pachaas = 50, સો/sau = 100

HINDI NUMBERS:
- एक/ek = 1, दो/do = 2, तीन/teen = 3, चार/char = 4, पाँच/paanch = 5
- छह/chhah = 6, सात/saat = 7, आठ/aath = 8, नौ/nau = 9, दस/das = 10
- पच्चीस/pachchis = 25, पचास/pachaas = 50, सौ/sau = 100

ENGLISH NUMBERS:
- one = 1, two = 2, three = 3, four = 4, five = 5
- twenty = 20, twenty-five = 25, fifty = 50, hundred = 100

💰 CURRENCY/PRICE INDICATORS:
- Gujarati: રૂપિયા/rupiya, વાળુ/vaalu, નો/no, ના/na
- Hindi: रुपये/rupay, वाला/wala, का/ka
- English: rupees, rs, price, rate
- Hinglish: valu, wala, ka, rupay

📏 QUANTITY TERMS (Fractional):

HALF (.5):
- સાડા/saada, સાડે/saade, ઢાઈ/dhai (Gujarati)
- साढ़ा/saadha, ढाई/dhai (Hindi)
- half, point five (English)

QUARTER MORE (+.25):
- સવા/sava, સાવા/saava (Gujarati)
- सवा/sava (Hindi)
- quarter more (English)

QUARTER LESS (-.25):
- પોણા/pona, પોણું/ponum (Gujarati)
- पौने/paune (Hindi)
- quarter less (English)

EXAMPLES:
- "સાડા બે" / "साढ़ा दो" / "sada be" = 2.5
- "સવા બે" / "सवा दो" / "sava be" = 2.25
- "પોણા ત્રણ" / "पौने तीन" / "pona tran" = 2.75

📐 UNIT RECOGNITION:
- Gujarati: મીટર/meter, ફૂટ/foot, પીસ/piece
- Hindi: मीटर/meter, फुट/foot, पीस/piece
- English: meter, metre, mtr, foot, ft, piece, pc, yard, yd
- Default: "meter"

🎯 PARSING RULES:
1. Identify PRICE (number + currency indicator)
2. Identify QUANTITY (number + fractional term if any)
3. Identify UNIT (or default to "meter")
4. Support mixed language in same sentence
5. Handle variations in spelling/pronunciation

OUTPUT FORMAT: Return ONLY valid JSON array. No markdown, no explanation, no extra text.
[{"price": number, "quantity": number, "unit": "meter"}, ...]

EXAMPLES:
Input: "પચ્ચીસ રૂપિયા પાંચ મીટર"
Output: [{"price": 25, "quantity": 5, "unit": "meter"}]

Input: "25 valu સાડા બે meter"
Output: [{"price": 25, "quantity": 2.5, "unit": "meter"}]

Input: "pachchis rupay sava be meter, बीस का ढाई मीटर"
Output: [{"price": 25, "quantity": 2.25, "unit": "meter"}, {"price": 20, "quantity": 2.5, "unit": "meter"}]

If input is unclear, return: []`;

    const userPrompt = `Parse this: "${input}"`;

    const response = await axios.post(
      GEMINI_API_URL,
      {
        contents: [{
          parts: [{
            text: `${systemPrompt}\n\n${userPrompt}`
          }]
        }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 500,
        }
      },
      {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000, // 10 second timeout
      }
    );

    const aiResponse = response.data.candidates[0].content.parts[0].text.trim();
    
    // Remove markdown code blocks if present
    let cleanedResponse = aiResponse
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .replace(/^[\s\S]*?(\[[\s\S]*\])[\s\S]*$/g, '$1') // Extract JSON array
      .trim();
    
    // Parse JSON
    const items = JSON.parse(cleanedResponse);

    // Validate structure
    if (!Array.isArray(items)) {
      throw new Error('Invalid response format');
    }

    // Validate each item
    const validItems = items.filter(item => 
      item.price && 
      item.quantity && 
      typeof item.price === 'number' && 
      typeof item.quantity === 'number' &&
      item.price > 0 &&
      item.quantity > 0
    );

    if (validItems.length === 0) {
      return { success: false, error: 'No valid items found' };
    }

    return { success: true, items: validItems };

  } catch (error) {
    console.error('Voice Parser Error:', error);
    
    // Detailed error messages
    if (error.response) {
      const errorMsg = error.response.data?.error?.message || 'Unknown API error';
      return { 
        success: false, 
        error: `Gemini API Error: ${errorMsg}` 
      };
    } else if (error.code === 'ECONNABORTED') {
      return { success: false, error: 'Request timeout. Check internet connection.' };
    } else if (error.message.includes('JSON')) {
      return { success: false, error: 'Failed to parse AI response' };
    }
    
    return { success: false, error: error.message || 'Unknown error' };
  }
};

/**
 * Offline fallback: Multi-language regex-based parser (no AI)
 * Supports Gujarati, Hindi, and English
 */
export const parseVoiceInputOffline = (input) => {
  try {
    const items = [];
    
    // Convert natural language numbers to digits
    const numberMap = {
      // Gujarati
      'એક': 1, 'ek': 1, 'બે': 2, 'be': 2, 'ત્રણ': 3, 'tran': 3, 'ચાર': 4, 'char': 4, 
      'પાંચ': 5, 'panch': 5, 'paanch': 5, 'છ': 6, 'chha': 6, 'સાત': 7, 'saat': 7,
      'આઠ': 8, 'aath': 8, 'નવ': 9, 'nav': 9, 'દસ': 10, 'das': 10,
      'પચ્ચીસ': 25, 'pachchis': 25, 'પચાસ': 50, 'pachaas': 50, 'સો': 100, 'sau': 100,
      
      // Hindi
      'एक': 1, 'दो': 2, 'do': 2, 'तीन': 3, 'teen': 3, 'पाँच': 5, 'छह': 6, 'chhah': 6,
      'सात': 7, 'आठ': 8, 'नौ': 9, 'nau': 9, 'पच्चीस': 25, 'पचास': 50,
      'बीस': 20, 'bees': 20, 'तीस': 30, 'tees': 30,
      
      // English
      'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
      'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
      'twenty': 20, 'thirty': 30, 'fifty': 50, 'hundred': 100
    };
    
    // Normalize input - replace natural numbers with digits
    let normalizedInput = input.toLowerCase();
    Object.keys(numberMap).forEach(word => {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      normalizedInput = normalizedInput.replace(regex, numberMap[word].toString());
    });
    
    // Enhanced pattern for multi-language
    // Matches: number + (currency indicator) + number + (unit)
    const currencyIndicators = 'valu|vaalu|wala|wala|ka|rupay|rupiya|રૂપિયા|रुपये|rupees|rs|price|rate|no|na|નો|ના';
    const unitIndicators = 'meter|metre|mtr|મીટર|मीटर|foot|ft|ફૂટ|फुट|piece|pc|પીસ|पीस|yard|yd';
    
    const pattern = new RegExp(
      `(\\d+(?:\\.\\d+)?)\\s*(?:${currencyIndicators})\\s*(\\d+(?:\\.\\d+)?)\\s*(?:${unitIndicators})?`,
      'gi'
    );
    
    let match;
    while ((match = pattern.exec(normalizedInput)) !== null) {
      const price = parseFloat(match[1]);
      let quantity = parseFloat(match[2]);
      const unitMatch = match[0].match(new RegExp(unitIndicators, 'i'));
      let unit = unitMatch ? unitMatch[0].toLowerCase() : 'meter';
      
      // Normalize unit names
      if (unit.includes('મીટર') || unit.includes('मीटर') || unit === 'metre' || unit === 'mtr') {
        unit = 'meter';
      } else if (unit.includes('ફૂટ') || unit.includes('फुट') || unit === 'ft') {
        unit = 'foot';
      } else if (unit.includes('પીસ') || unit.includes('पीस') || unit === 'pc') {
        unit = 'piece';
      } else if (unit === 'yd') {
        unit = 'yard';
      }
      
      // Handle fractional terms in original input
      const originalSegment = input.toLowerCase();
      
      // Half (.5) - Gujarati, Hindi, English
      if (originalSegment.match(/સાડા|સાડે|saada|saade|साढ़ा|saadha|ઢાઈ|ढाई|dhai|half/i)) {
        const baseNum = Math.floor(quantity);
        quantity = baseNum + 0.5;
      }
      
      // Quarter more (+.25) - Gujarati, Hindi
      if (originalSegment.match(/સવા|સાવા|sava|saava|सवा/i)) {
        const baseNum = Math.floor(quantity);
        quantity = baseNum + 0.25;
      }
      
      // Quarter less (-.25) - Gujarati, Hindi
      if (originalSegment.match(/પોણા|પોણું|pona|ponum|पौने|paune/i)) {
        const baseNum = Math.floor(quantity);
        quantity = baseNum - 0.25;
      }
      
      if (price > 0 && quantity > 0) {
        items.push({ price, quantity, unit });
      }
    }
    
    return items.length > 0 
      ? { success: true, items } 
      : { success: false, error: 'No items found. Try: "25 rupay 5 meter"' };
      
  } catch (error) {
    return { success: false, error: error.message };
  }
};
