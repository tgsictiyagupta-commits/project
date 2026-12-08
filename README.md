# Visualization of Wave Propagation and Polarization (Linear, Circular, Elliptical) in Anisotropic Media

An interactive **Physics Virtual Lab** web application for exploring monochromatic electromagnetic wave propagation and polarization transformations in lossless anisotropic crystals. Built with **HTML5**, **CSS3**, **vanilla JavaScript**, **Three.js** (global CDN build), and **MathJax** — with zero backend or build step required.

## Running the Lab

Open `index.html` directly in any modern browser (`file://`), or serve the directory over a local static web server if preferred.

## Sections

- **Aim**: Experiment objective, learning outcomes, and key physical parameters.
- **Theory**: Illustrated reference with MathJax equations and inline SVG diagrams covering EM waves, isotropic vs. anisotropic media, birefringence, ordinary and extraordinary rays, optic axis, phase retardation, linear/circular/elliptical polarization, quarter- and half-wave plates, Stokes parameters, and the Poincaré sphere.
- **Pretest & Posttest**: 5 multiple-choice questions each with instant scoring, answer highlighting, and explanations.
- **Procedure**: Step-by-step guided instructions for running the virtual experiment.
- **Simulation**: Real-time 3D and 2D polarization studio.
- **References**: Standard optics textbooks (*Hecht, Optics*; *Born & Wolf, Principles of Optics*; *Saleh & Teich*; *Goldstein*).
- **Feedback**: Interactive feedback form with validation and on-screen confirmation.

## Physics Model

Assuming a lossless anisotropic crystal with principal axes along $x$ and $y$, normal incidence along $+z$, and crystal span $z \in [0, L]$:

- **Inside the crystal ($0 \le z \le L$)**:
  - $E_x(z, t) = A_x \cos(k_x z - \omega t)$, $k_x = \frac{2\pi n_x}{\lambda}$
  - $E_y(z, t) = A_y \cos(k_y z - \omega t + \delta_0)$, $k_y = \frac{2\pi n_y}{\lambda}$
  - $\delta(z) = \delta_0 + \frac{2\pi(n_y - n_x)z}{\lambda}$
- **Outside the crystal ($z < 0$ and $z > L$)**: Free-space propagation ($n = 1$) with continuous phase across both crystal boundaries ($z = 0$ and $z = L$).
- **Stokes Parameters & Ellipse Geometry**:
  - $S_0 = A_x^2 + A_y^2$, $S_1 = A_x^2 - A_y^2$, $S_2 = 2A_x A_y \cos\delta$, $S_3 = 2A_x A_y \sin\delta$
  - Orientation angle $\psi = \frac{1}{2}\operatorname{atan2}(S_2, S_1)$
  - Ellipticity angle $\chi = \frac{1}{2}\arcsin(S_3 / S_0)$
- **Handedness (IEEE Convention)**: $\sin\delta > 0$ is Right-Handed (RH); $\sin\delta < 0$ is Left-Handed (LH).
- **Visualization Scaling**: Optical time is slowed down (~$10^{15}\times$) and spatial dimensions are scaled to micrometres ($\mu\text{m}$) for clear inspection.

## Simulation Features

- **Interactive Controls**: Amplitudes $A_x, A_y$, initial phase $\delta_0$, visible wavelength $\lambda$ (400–700 nm), principal indices $n_x, n_y$, crystal length $L$ ($\mu\text{m}$), movable probe position $z$ ($\mu\text{m}$), animation speed, and curve visibility toggles.
- **Presets**:
  - `Linear` ($A_x = A_y = 1, \delta_0 = 0^\circ$)
  - `Circular` ($A_x = A_y = 1, \delta_0 = 90^\circ$)
  - `Elliptical` ($A_x = 1.2, A_y = 0.7, \delta_0 = 60^\circ$)
  - `Quarter-wave plate` (converts $+45^\circ$ linear input to right-handed circular output)
  - `Half-wave plate` (rotates $+45^\circ$ linear input to $-45^\circ$ linear output)
  - `Calcite (1.658, 1.486)`
  - `Quartz (1.544, 1.553)`
- **Visualizations**:
  - **3D View (Three.js)**: Interactive orbit/zoom scene showing $E_x$, $E_y$, resultant $\vec{E}$ vectors, transparent crystal block, and movable probe plane.
  - **2D Polarization Ellipse**: Real-time ellipse locus, instantaneous $\vec{E}$ vector, and rotation direction arrow at probe position $z$.
  - **Graphs**: $E_x, E_y$ vs. scaled time, and $\delta(z)$ vs. $z$.
  - **Poincaré Sphere**: Rotatable 3D sphere plotting the polarization trajectory through the crystal.
- **Exports**: `Export CSV` downloads sampled spatial and Stokes data; `Save PNG` downloads a composite snapshot of all plots and readouts.

## Project Structure

```text
├── index.html
├── README.md
├── css/
│   └── styles.css
└── js/
    ├── physics.js
    ├── simulation3d.js
    ├── visualizations2d.js
    ├── quizzes.js
    └── main.js
```
