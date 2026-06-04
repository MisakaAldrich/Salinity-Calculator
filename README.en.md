# Salinity Calculator

A browser-based salinity calculator for aquarium maintenance, routine laboratory work, and surface-pressure engineering estimates.

The project provides:

- bidirectional specific gravity and salinity conversion
- sample-temperature and instrument-reference-temperature correction
- hydrometer calibration report correction
- salinity adjustment planning for top-off, replacement water, and solid salt addition

The current implementation uses `TEOS-10 / GSW-JS` as its thermodynamic basis and runs entirely on the client side.

## Features

- Specific gravity `↔` salinity conversion
- Reference temperature presets for `17.5°C`, `20°C`, `25°C`, and custom input
- Hydrometer calibration report correction with linear interpolation
- Calibration report import/export
- Browser-side persistence for calibration settings
- Salinity adjustment calculator
- Solid salt mass estimation
- Built-in technical notes and source references

## Preview

Open `index.html` directly in a browser. No build step or backend service is required.

## Project Structure

```text
.
├─ index.html
├─ styles.css
├─ app.js
└─ vendor/
   └─ teos10/
      ├─ TEOS10_gsw_saar_data.js
      ├─ TEOS10_gsw_oceanographic_toolbox_min.js
      └─ TEOS10_gsw_saar_min.js
```

## Usage

### 1. Conversion

The conversion module supports two directions:

- `Specific Gravity → Salinity`
- `Salinity → Specific Gravity`

Inputs include:

- measured specific gravity or salinity value
- sample temperature
- instrument reference temperature

Hydrometer calibration report correction is applied only in the `Specific Gravity → Salinity` path.

### 2. Calibration Report Correction

The calibration panel accepts tabulated report values for:

- nominal specific gravity
- correction value
- uncertainty

Correction values are interpolated linearly between adjacent report points. The tool supports:

- manual editing
- JSON export
- JSON or CSV import
- automatic browser-side persistence

### 3. Salinity Adjustment

The adjustment module supports:

- direct addition
- equal-volume water replacement
- solid salt addition

This is intended for practical planning rather than full thermodynamic mixture simulation.

## Technical Basis

### Thermodynamic Model

Density calculations are based on the official `TEOS-10 / GSW-JS` toolbox.

In the current UI:

- displayed salinity is entered as a numeric salinity value
- the conversion workflow uses `SP = Sdisp`
- `SR` is obtained from `gsw_sr_from_sp(SP)`
- `SA ≈ SR` is used as an engineering approximation under the current input model
- density is evaluated with `gsw_rho_t_exact(SA, t, p)`

The current implementation assumes:

- `p = 0 dbar`

This makes the tool suitable for:

- surface conditions
- atmospheric-pressure scenarios
- aquarium maintenance
- routine laboratory estimation

### Specific Gravity Conversion

Salinity to specific gravity:

```text
SG = ρsw(Sdisp, tsample) / ρw(tref)
```

Specific gravity to salinity:

```text
ρtarget = SG × ρw(tref)
F(Sdisp) = ρsw(Sdisp, tsample) - ρtarget = 0
```

The inverse conversion is solved numerically with bisection.

### Calibration Report Correction

```text
SGcorrected = SGmeasured + Correction(SGmeasured)
```

For two adjacent calibration points, the correction is interpolated as:

```text
Correction(SG) = C1 + (C2 - C1) × (SG - SG1) / (SG2 - SG1)
```

### Salinity Adjustment

Direct addition:

```text
Vadd = Vtank × (Starget - Scurrent) / (Ssource - Starget)
```

Equal-volume replacement:

```text
Vreplace = Vtank × (Starget - Scurrent) / (Snew - Scurrent)
```

Solid salt addition:

```text
Msalt = Msystem × (Starget - Scurrent) / (1000 - Starget)
```

## Scope and Limitations

- The current implementation fixes pressure at `0 dbar`
- Geographic position is not part of the input model
- Absolute salinity is approximated as `SA ≈ SR`
- Displayed salinity is presented in a practical `ppt`-style UI format
- Calibration uncertainty is displayed but not yet propagated into final salinity uncertainty

For research-grade oceanographic workflows, the project should be extended with:

- full `gsw_sa_from_sp(SP, p, lon, lat)` support
- explicit pressure input
- explicit location input
- uncertainty propagation

## References

- [TEOS-10 Official Website](https://www.teos-10.org/index.htm)
- [TEOS-10 Manual (2015)](https://www.teos-10.org/pubs/TEOS-10_Manual.pdf)
- [GSW-JS Repository](https://github.com/TEOS-10/GSW-JS)
- [Getting Started with TEOS-10 and the Gibbs Seawater Oceanographic Toolbox](http://www.teos-10.org/pubs/Getting_Started.pdf)
- [gsw_rho_t_exact](https://www.teos-10.org/pubs/gsw/html/gsw_rho_t_exact.html)
- [gsw_SR_from_SP](https://www.teos-10.org/pubs/gsw/v3_06/html/gsw_SR_from_SP.html)

## License

This project is licensed under the MIT License. See [LICENSE](./LICENSE) for details.
