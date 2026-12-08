"use strict";

const unitConverter = (() => {
  const inch = 0.0254;
  const foot = 12 * inch;
  const mile = 1609.344;
  const pound = 0.45359237;
  const usGallon = 3.785411784;
  const imperialGallon = 4.54609;

  function unit(symbol, label, factor, aliases = []) {
    return { symbol, label, factor, aliases };
  }

  const categories = {
    length: { label: "Length", pair: ["ft", "cm"], example: "5 ft 11 in", units: [
      unit("mm", "Millimeters", 0.001, ["millimeter", "millimetre", "millimetres"]),
      unit("cm", "Centimeters", 0.01, ["centimeter", "centimetre", "centimetres"]),
      unit("m", "Meters", 1, ["meter", "metre", "metres"]),
      unit("km", "Kilometers", 1000, ["kilometer", "kilometre", "kilometres"]),
      unit("in", "Inches", inch, ["inch", '"', "″"]),
      unit("ft", "Feet", foot, ["foot", "'", "′"]),
      unit("yd", "Yards", 3 * foot, ["yard"]),
      unit("mi", "Miles", mile, ["mile"]),
      unit("nmi", "Nautical miles", 1852, ["nautical mile"])
    ] },
    area: { label: "Area", pair: ["ft²", "m²"], example: "125 ft²", units: [
      unit("cm²", "Square centimeters", 0.0001, ["cm2", "cm^2"]),
      unit("m²", "Square meters", 1, ["m2", "m^2", "square meter", "square metre", "square metres"]),
      unit("km²", "Square kilometers", 1e6, ["km2", "km^2", "square kilometer"]),
      unit("in²", "Square inches", inch ** 2, ["in2", "in^2", "square inch"]),
      unit("ft²", "Square feet", foot ** 2, ["ft2", "ft^2", "sq ft", "square foot"]),
      unit("yd²", "Square yards", (foot * 3) ** 2, ["yd2", "yd^2", "square yard"]),
      unit("mi²", "Square miles", mile ** 2, ["mi2", "mi^2", "square mile"]),
      unit("ac", "Acres", 43560 * foot ** 2, ["acre"]),
      unit("ha", "Hectares", 10000, ["hectare"])
    ] },
    volume: { label: "Volume", pair: ["gal (US)", "L"], example: "1 imperial gal", units: [
      unit("mL", "Milliliters", 0.001, ["milliliter", "millilitre", "millilitres"]),
      unit("L", "Liters", 1, ["liter", "litre", "litres"]),
      unit("m³", "Cubic meters", 1000, ["m3", "m^3", "cubic meter", "cubic metre"]),
      unit("fl oz (US)", "US fluid ounces", usGallon / 128, ["us fl oz", "us fluid ounce"]),
      unit("cup (US)", "US cups", usGallon / 16, ["cup", "us cup"]),
      unit("pt (US)", "US liquid pints", usGallon / 8, ["us pt", "us pint"]),
      unit("qt (US)", "US liquid quarts", usGallon / 4, ["us qt", "us quart"]),
      unit("gal (US)", "US liquid gallons", usGallon, ["us gal", "gal us", "us gallon"]),
      unit("fl oz (imp)", "Imperial fluid ounces", imperialGallon / 160, ["imperial fl oz", "uk fl oz", "imperial fluid ounce"]),
      unit("pt (imp)", "Imperial pints", imperialGallon / 8, ["imperial pt", "uk pint", "imperial pint"]),
      unit("gal (imp)", "Imperial gallons", imperialGallon, ["imperial gal", "gal imp", "uk gal", "imperial gallon", "uk gallon"])
    ] },
    mass: { label: "Mass", pair: ["lb", "kg"], example: "2 lb 8 oz", units: [
      unit("mg", "Milligrams", 0.000001, ["milligram"]),
      unit("g", "Grams", 0.001, ["gram"]),
      unit("kg", "Kilograms", 1, ["kilogram"]),
      unit("t", "Metric tonnes", 1000, ["tonne", "tonnes", "metric ton"]),
      unit("oz", "Ounces", pound / 16, ["ounce"]),
      unit("lb", "Pounds", pound, ["lbs", "pound"]),
      unit("st", "Stone", 14 * pound, ["stones"])
    ] },
    temperature: { label: "Temperature", pair: ["°F", "°C"], example: "68 °F", units: [
      { ...unit("°C", "Celsius", 1, ["c", "degrees celsius"]), toBase: (value) => value, fromBase: (value) => value },
      { ...unit("°F", "Fahrenheit", 1, ["f", "degrees fahrenheit"]),
        toBase: (value) => (value - 32) * 5 / 9, fromBase: (value) => value * 9 / 5 + 32 },
      { ...unit("K", "Kelvin", 1, ["kelvins"]),
        toBase: (value) => value - 273.15, fromBase: (value) => value + 273.15 }
    ] },
    speed: { label: "Speed", pair: ["mph", "km/h"], example: "65 mph", units: [
      unit("m/s", "Meters per second", 1, ["mps", "meter per second"]),
      unit("km/h", "Kilometers per hour", 1000 / 3600, ["kph", "kmh", "kilometer per hour"]),
      unit("mph", "Miles per hour", mile / 3600, ["mi/h", "mile per hour"]),
      unit("kn", "Knots", 1852 / 3600, ["kt", "kts", "knot"]),
      unit("ft/s", "Feet per second", foot, ["fps", "foot per second"])
    ] },
    time: { label: "Duration", pair: ["h", "min"], example: "2 h 15 min", units: [
      unit("ms", "Milliseconds", 0.001, ["millisecond"]),
      unit("s", "Seconds", 1, ["sec", "secs", "second"]),
      unit("min", "Minutes", 60, ["m", "mins", "minute"]),
      unit("h", "Hours", 3600, ["hr", "hrs", "hour"]),
      unit("d", "Days", 86400, ["day"]),
      unit("wk", "Weeks", 604800, ["w", "week"])
    ] },
    data: { label: "Digital storage", pair: ["GB", "GiB"], example: "500 GB", caseSensitive: true, units: [
      unit("b", "Bits", 0.125, ["bit"]),
      unit("B", "Bytes", 1, ["byte"]),
      unit("kb", "Kilobits", 1000 / 8, ["kilobit"]),
      unit("Mb", "Megabits", 1e6 / 8, ["megabit"]),
      unit("Gb", "Gigabits", 1e9 / 8, ["gigabit"]),
      unit("kB", "Kilobytes", 1000, ["KB", "kilobyte"]),
      unit("MB", "Megabytes", 1e6, ["megabyte"]),
      unit("GB", "Gigabytes", 1e9, ["gigabyte"]),
      unit("TB", "Terabytes", 1e12, ["terabyte"]),
      unit("KiB", "Kibibytes", 1024, ["kibibyte"]),
      unit("MiB", "Mebibytes", 1024 ** 2, ["mebibyte"]),
      unit("GiB", "Gibibytes", 1024 ** 3, ["gibibyte"]),
      unit("TiB", "Tebibytes", 1024 ** 4, ["tebibyte"])
    ] },
    pressure: { label: "Pressure", pair: ["psi", "bar"], example: "32 psi", units: [
      unit("Pa", "Pascals", 1, ["pascal"]),
      unit("kPa", "Kilopascals", 1000, ["kilopascal"]),
      unit("hPa", "Hectopascals", 100, ["hectopascal", "mbar", "millibar", "millibars"]),
      unit("bar", "Bar", 100000, ["bars"]),
      unit("atm", "Standard atmospheres", 101325, ["atmosphere", "atmospheres"]),
      unit("psi", "Pounds per square inch", pound * 9.80665 / inch ** 2)
    ] }
  };

  const numberPattern = /^[+-]?(?:\d+\s+\d+\/\d+|\d+\/\d+|(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+)?)/;
  const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const category of Object.values(categories)) {
    category.tokens = category.units.flatMap((entry) => [entry.symbol, entry.label, ...entry.aliases].map((alias) => ({
      entry,
      expression: new RegExp("^" + escape(alias).replaceAll(" ", "\\s+") + "(?=$|[\\s+\\-\\d])",
        category.caseSensitive && (alias === entry.symbol || alias === "KB") ? "" : "i")
    }))).sort((a, b) => b.expression.source.length - a.expression.source.length);
  }

  function readNumber(token) {
    if (!token.includes("/")) return Number(token.replace(",", "."));
    const sign = token.startsWith("-") ? -1 : 1;
    const [main, divisor] = token.replace(/^[+-]/, "").split("/");
    const pieces = main.trim().split(/\s+/).map(Number);
    return sign * ((pieces.length === 2 ? pieces[0] : 0) + pieces.at(-1) / Number(divisor));
  }

  function convertInput(source, category, from) {
    let remaining = source.trim().replaceAll("−", "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
    if (!remaining) return undefined;
    const terms = [];
    while (remaining) {
      const match = numberPattern.exec(remaining);
      if (!match) throw new RangeError("Enter a number or a mixed measurement.");
      const number = readNumber(match[0]);
      remaining = remaining.slice(match[0].length).trimStart();
      let entry;
      for (const token of category.tokens) {
        const unitMatch = token.expression.exec(remaining);
        if (!unitMatch) continue;
        entry = token.entry;
        remaining = remaining.slice(unitMatch[0].length).trimStart();
        break;
      }
      if (!entry && remaining) throw new RangeError("Use units from the selected measurement category.");
      terms.push({ number, entry, sign: /^[+-]/.test(match[0]) ? match[0][0] : "" });
    }

    if (terms.length > 1 && (category === categories.temperature || terms.some(({ entry }) => !entry))) {
      throw new RangeError(category === categories.temperature ? "Enter one temperature at a time." : "Include a unit after each value.");
    }
    const explicit = Boolean(terms[0].entry);
    const entireValueIsNegative = terms.length > 1 && terms[0].sign === "-" && terms.slice(1).every(({ sign }) => !sign);
    const base = terms.reduce((sum, { number, entry = from }, index) => {
      const value = entireValueIsNegative && index > 0 ? -number : number;
      return sum + (entry.toBase ? entry.toBase(value) : value * entry.factor);
    }, 0);
    if (!Number.isFinite(base)) throw new RangeError("Enter a finite value within the supported range.");
    return { base, explicit };
  }

  function fromBase(base, target) {
    return target.fromBase ? target.fromBase(base) : base / target.factor;
  }

  return { categories, convertInput, fromBase };
})();
