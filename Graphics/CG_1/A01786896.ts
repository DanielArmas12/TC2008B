/*
 * Actividad CG 1, dibuje una cara que permite realizar transformaciones alrededor de un pivote.
 * Ademas agregue un menu que te permite elegir el orden en el que se aplican estas transformaciones.
 * Daniel Jose Armas Azar - A01786896
 * 2026-11-16
 */

'use strict';

import * as twgl from 'twgl-base.js';
import GUI from 'lil-gui';
import { diamond} from '../libs/shapes.js';
import { V2, M3, type Vec2, type Mat3 } from '../libs/2d-lib.js';
import { Scene } from '../libs/scene.js';
import { type Color } from '../libs/color.js';

// Import the shaders from external files
import vsGLSL from './vs_matrices_vcolor.glsl?raw';
import fsGLSL from './fs_vertex_color.glsl?raw';

/* 
Genere una función basada en el smiley, en donde utilice ciclos for para marcar los puntos alrededor del centro, 
en lugar de colocarnos uno por uno. Ademas estos puntos los utilice despues como vertices para unir los triangulos y 
generar una cara redonda.  Este ciclo for calcula el angulo en radianes de cada punto, y con coseno y 
seno multiplicados por el radio obtuve la posicion en x y en y de cada punto.


*/
function face(radius: number) : twgl.Arrays {
    // The arrays are initially empty
    const positionData: number[] = [];
    const colorData: number[] = [];
    const indexData: number[] = [];

    //Numero de rebanadas
    const n = 64;

    //Vertice 0
    positionData.push(0, 0);
    colorData.push(1, 0.4, 0.7, 1);

    //Puntos de la orilla
    for (let i = 0; i < n; i++){
        const angulo = 2 * Math.PI * i / n;
        positionData.push(radius * Math.cos(angulo), radius * Math.sin(angulo));
        colorData.push(1, 0.4, 0.7, 1);
    }

    //Uniones, otro for para unir cada par de puntos con el centro
    for (let j = 1; j < n; j++){
        let k = j+1;
        indexData.push(0, j, k)
    }
    //Ultimo punto para cerrar mi circulo
    indexData.push(0, n, 1);

    //Ojo izquierdo
    let start = positionData.length / 2;
    positionData.push(-75, 60);
    positionData.push(-30, 60);
    positionData.push(-50, 20);
    colorData.push(0,0,0,1);
    colorData.push(0,0,0,1);
    colorData.push(0,0,0,1);
    indexData.push(start, start + 1, start + 2);

    //Ojo derecho
    let second_start = positionData.length / 2;
    positionData.push(75, 60);
    positionData.push(30, 60);
    positionData.push(50, 20);
    colorData.push(0,0,0,1);
    colorData.push(0,0,0,1);
    colorData.push(0,0,0,1);
    indexData.push(second_start, second_start + 1, second_start + 2);

    //Boca
    let third_start = positionData.length / 2;
    positionData.push(-75, -40);
    positionData.push(75, -40);
    positionData.push(0, -80);
    colorData.push(0,0,0,1);
    colorData.push(0,0,0,1);
    colorData.push(0,0,0,1);
    indexData.push(third_start, third_start + 1, third_start + 2);

    //Sombrero
    let fourth_start = positionData.length / 2;
    positionData.push(0, 160);
    positionData.push(160, 100);
    positionData.push(-160, 100);
    colorData.push(0,0,0,1);
    colorData.push(0,0,0,1);
    colorData.push(0,0,0,1);
    indexData.push(fourth_start, fourth_start + 1, fourth_start + 2);


    const arrays: twgl.Arrays = {
        a_position: { numComponents: 2, data: positionData },
        a_color:    { numComponents: 4, data: colorData },
        indices:    { numComponents: 3, data: indexData },
    };

    console.log(arrays);

    return arrays;
}

/*
 * Subclass of Scene with the particular objects and settings for this example.
 * Specifies the objects that will be used, and the UI operations available.
 */
class RotationScene extends Scene {
    //Obejto que guarda el orden de transformación, le asigne un orden predetermiando pero cambia segun la opción elegida, como se utilizo en 10_3D/04_parse_obj
    settings = {
            order: 'scale -> translation -> rotation'
        };
    constructor(gl: WebGL2RenderingContext) {
        super(gl, vsGLSL, fsGLSL);

        // Create the objects for this scene, function face made by me
        const model = this.addObject('model', face(150),
            [ Math.random(), Math.random(), Math.random(), 1 ]);
        model.transforms.t.x = gl.canvas.width / 2;
        model.transforms.t.y = gl.canvas.height / 2;

        const pivot = this.addObject('pivot', diamond(30),
            [ 0.6, 0.6, 0.6, 1]);
        pivot.transforms.t.x = gl.canvas.width / 2;
        pivot.transforms.t.y = gl.canvas.height / 2;
    }

    // Method to draw the scene.
    protected render(): void {
        const { gl, programInfo } = this;
        const model = this.getObject('model');
        const pivot = this.getObject('pivot');

        // Vector to the position of the model
        const v2_trans: Vec2 = V2.create(model.transforms.t.x, model.transforms.t.y);
        const v2_scale: Vec2 = V2.create(model.transforms.s.x, model.transforms.s.y);

        // Vector to translate the pivot to the center of the world
        const v2_pivot_to_center: Vec2 = V2.create(-pivot.transforms.t.x,
                                                   -pivot.transforms.t.y);
        // Vector to translate the pivot back to its original position
        const v2_center_to_pivot: Vec2 = V2.create(pivot.transforms.t.x,
                                                   pivot.transforms.t.y);

        //Son las matrices de la cara, para escalar, rotar (necesita pivot to Center y Center to Pivot para girar alrededor del pivote) y trasladar
        const scale = M3.scale(v2_scale);
        const translate = M3.translation(v2_trans);
        const rotate = M3.rotation(model.transforms.rr.z);
        const pivotToCenter = M3.translation(v2_pivot_to_center);
        const CenterToPivot = M3.translation(v2_center_to_pivot);

        // Create a composite transform matrix
        let modelTransforms: Mat3 = M3.identity();
        //Combina las matrices según el orden elegido en el menú
        //Cree una variable para el orden
        const order = this.settings.order;
        //Depende de que opción se selecciono, es el orden en el que se generan las transformaciones
        //Para rotar siempre tenemos que mover el pivote como origen, girar y depues regresar
        if ( order == 'scale -> rotation -> translation'){
            modelTransforms = M3.multiply(scale, modelTransforms);
            modelTransforms = M3.multiply(pivotToCenter, modelTransforms);
            modelTransforms = M3.multiply(rotate, modelTransforms);
            modelTransforms = M3.multiply(CenterToPivot, modelTransforms);
            modelTransforms = M3.multiply(translate, modelTransforms);
        }
        else if ( order == 'scale -> translation -> rotation'){
            modelTransforms = M3.multiply(scale, modelTransforms);
            modelTransforms = M3.multiply(translate, modelTransforms);
            modelTransforms = M3.multiply(pivotToCenter, modelTransforms);
            modelTransforms = M3.multiply(rotate, modelTransforms);
            modelTransforms = M3.multiply(CenterToPivot, modelTransforms);
        }
        else if ( order == 'translation -> scale -> rotation'){
            modelTransforms = M3.multiply(translate, modelTransforms);
            modelTransforms = M3.multiply(scale, modelTransforms);
            modelTransforms = M3.multiply(pivotToCenter, modelTransforms);
            modelTransforms = M3.multiply(rotate, modelTransforms);
            modelTransforms = M3.multiply(CenterToPivot, modelTransforms);

        }

        else if(order == 'rotation -> translation -> scale'){
            modelTransforms = M3.multiply(pivotToCenter, modelTransforms);
            modelTransforms = M3.multiply(rotate, modelTransforms);
            modelTransforms = M3.multiply(CenterToPivot, modelTransforms);
            modelTransforms = M3.multiply(translate, modelTransforms);
            modelTransforms = M3.multiply(scale, modelTransforms);

        }

        else if(order == 'rotation -> scale -> translation'){
            modelTransforms = M3.multiply(pivotToCenter, modelTransforms);
            modelTransforms = M3.multiply(rotate, modelTransforms);
            modelTransforms = M3.multiply(CenterToPivot, modelTransforms);
            modelTransforms = M3.multiply(scale, modelTransforms);
            modelTransforms = M3.multiply(translate, modelTransforms);

        }

        gl.useProgram(programInfo.program);

        let uniforms = {
            u_resolution: [gl.canvas.width, gl.canvas.height],
            u_transforms: modelTransforms,
            u_color: model.color,
        };
        twgl.setUniforms(programInfo, uniforms);
        gl.bindVertexArray(model.vao);
        twgl.drawBufferInfo(gl, model.bufferInfo);

        // Transform matrices for the pivot
        const translateMatrixPivot: Mat3 = M3.translation(v2_center_to_pivot);

        // Composite transform matrix for the pivot (only translation)
        let pivotTransforms: Mat3 = M3.identity();
        pivotTransforms = M3.multiply(translateMatrixPivot, pivotTransforms);

        uniforms = {
            u_resolution: [gl.canvas.width, gl.canvas.height],
            u_transforms: pivotTransforms,
            u_color: pivot.color,
        };
        twgl.setUniforms(programInfo, uniforms);
        gl.bindVertexArray(pivot.vao);
        twgl.drawBufferInfo(gl, pivot.bufferInfo);
    }

    setupUI(): void {
        const { gl } = this;
        const model = this.getObject('model');
        const pivot = this.getObject('pivot');

        const gui = new GUI();

        //Cree el menu desplegable para elegir el orden de las transformaciones
        gui.add(this.settings, 'order', [
            'scale -> rotation -> translation',
            'scale -> translation -> rotation',
            'translation -> scale -> rotation',
            'rotation -> translation -> scale',
            'rotation -> scale -> translation'
        ]);

        const modelFolder = gui.addFolder('Model');

        const traFolder = modelFolder.addFolder('Translation');
        traFolder.add(model.transforms.t, 'x', 0, gl.canvas.width)
            .onChange((value: number) => {
                model.transforms.t.x = value;
            });
        traFolder.add(model.transforms.t, 'y', 0, gl.canvas.height)
            .onChange((value: number) => {
                model.transforms.t.y = value;
            });

        const rotFolder = modelFolder.addFolder('Rotation');
        rotFolder.add(model.transforms.rr, 'z', 0, Math.PI * 2)
            .onChange((value: number) => {
                model.transforms.rr.z = value;
            });

        const scaFolder = modelFolder.addFolder('Scale');
        scaFolder.add(model.transforms.s, 'x', -5, 5)
            .onChange((value: number) => {
                model.transforms.s.x = value;
            });
        scaFolder.add(model.transforms.s, 'y', -5, 5)
            .onChange((value: number) => {
                model.transforms.s.y = value;
            });

        const colorFolder = modelFolder.addFolder('Color');
        colorFolder.addColor(model, 'color')
            .onChange((value: Color) => {
                model.color = value;
            });

        const pivotFolder = gui.addFolder('Pivot');
        const pivotTraFolder = pivotFolder.addFolder('Translation');
        pivotTraFolder.add(pivot.transforms.t, 'x', 0, gl.canvas.width)
            .onChange((value: number) => {
                pivot.transforms.t.x = value;
            });
        pivotTraFolder.add(pivot.transforms.t, 'y', 0, gl.canvas.height)
            .onChange((value: number) => {
                pivot.transforms.t.y = value;
            });
    }
}

/*
 * Main function to initialize the WebGL context, create the scene, and set up the UI.
 */
function main(): void {
    const canvas = document.querySelector('canvas');
    if (!canvas) {
        throw new Error('No canvas element found in the document');
    }

    const gl = canvas.getContext('webgl2');
    if (!gl) {
        throw new Error('WebGL2 is not supported by this browser');
    }

    const scene = new RotationScene(gl);
    scene.setupUI();
    scene.draw(0);
}

main()
